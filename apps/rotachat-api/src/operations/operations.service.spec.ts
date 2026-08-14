import { ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../database/prisma.service";
import { UserRole } from "../users/user-role.enum";
import { OperationsService } from "./operations.service";

describe("OperationsService", () => {
  const configService = {
    get: jest.fn((key: string, fallback: string) => {
      const values: Record<string, string> = {
        ROTATAKIP_API_URL: "http://rotatakip.test/api",
        ROTATAKIP_DEFAULT_REGION: "Marmara",
        ROTATAKIP_DEFAULT_PROVINCE: "İstanbul",
      };
      return values[key] ?? fallback;
    }),
  } as unknown as ConfigService;
  const jwtService = {
    signAsync: jest.fn(async () => "short-lived-operations-token"),
  } as unknown as JwtService;
  const prismaService = {
    enabled: false,
  } as PrismaService;
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "personnel@ello.com",
    role: UserRole.User,
  };

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it("loads pending work through a short-lived personnel token", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify([{ id: "wo_1" }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(service.findPendingWorkOrders(user)).resolves.toEqual([
      { id: "wo_1" },
    ]);
    expect(jwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: user.id,
        role: "personnel",
        personnelId: user.id,
        region: "Marmara",
      }),
      { expiresIn: "5m" },
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "http://rotatakip.test/api/work-orders/pending",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer short-lived-operations-token",
        }),
      }),
    );
  });

  it("forwards the selected vehicle while accepting work", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "wo_1", status: "accepted" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.claimWorkOrder("wo_1", { vehicleId: "vehicle_1" }, user);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://rotatakip.test/api/work-orders/wo_1/claim",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ vehicleId: "vehicle_1" }),
      }),
    );
  });

  it("forwards personnel progress updates to RotaTakip", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "wo_1", status: "en_route" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.updateWorkOrderStatus("wo_1", { status: "en_route" }, user);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://rotatakip.test/api/work-orders/wo_1/status",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ status: "en_route" }),
      }),
    );
  });

  it("forwards a completion file as multipart evidence", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "artifact_1",
          kind: "completion_report",
          fileName: "rapor.pdf",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.uploadCompletionFile(
      "wo_1",
      {
        originalname: "rapor.pdf",
        mimetype: "application/pdf",
        size: 4,
        buffer: Buffer.from("test"),
      },
      user,
    );

    const [, init] = fetchMock.mock.calls[0];
    const formData = init?.body as FormData;
    const headers = init?.headers as Record<string, string>;
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://rotatakip.test/api/work-orders/wo_1/artifacts",
    );
    expect(init?.method).toBe("POST");
    expect(formData.get("kind")).toBe("completion_report");
    expect(formData.get("title")).toBe("İş bitirme dosyası");
    expect((formData.get("file") as File).name).toBe("rapor.pdf");
    expect(headers["Content-Type"]).toBeUndefined();
    expect(headers.Authorization).toBe("Bearer short-lived-operations-token");
  });

  it("forwards customer approval evidence as an image artifact", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "artifact_approval",
          kind: "customer_approval_photo",
          fileName: "onay.png",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.uploadCustomerApprovalFile(
      "wo_1",
      {
        originalname: "onay.png",
        mimetype: "image/png",
        size: 4,
        buffer: Buffer.from("test"),
      },
      "Saha yetkilisi",
      user,
    );

    const [, init] = fetchMock.mock.calls[0];
    const formData = init?.body as FormData;
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://rotatakip.test/api/work-orders/wo_1/artifacts",
    );
    expect(formData.get("kind")).toBe("customer_approval_photo");
    expect(formData.get("title")).toBe("Müşteri onay kanıtı");
    expect(formData.get("approvalName")).toBe("Saha yetkilisi");
    expect((formData.get("file") as File).name).toBe("onay.png");
  });

  it("forwards a pre-quorum withdrawal to RotaTakip", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "wo_1", status: "pending" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.withdrawFromWorkOrder("wo_1", user);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://rotatakip.test/api/work-orders/wo_1/withdraw",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
  });

  it("forwards personnel vehicle releases to RotaTakip", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "vehicle_1", status: "available" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.releaseVehicle("vehicle_1", user);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://rotatakip.test/api/vehicles/vehicle_1/release",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
  });

  it("returns the active work assigned to the current personnel", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "pending",
            status: "pending",
          },
          {
            id: "current",
            status: "staffing",
            activePersonnelIds: [user.id],
          },
          {
            id: "other",
            status: "accepted",
            currentPersonnelId: "other-personnel",
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(service.findCurrentWorkOrder(user)).resolves.toEqual({
      id: "current",
      status: "staffing",
      activePersonnelIds: [user.id],
    });
  });

  it("does not let a RotaChat admin claim personnel work", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.claimWorkOrder("wo_1", {}, { ...user, role: UserRole.Admin }),
    ).rejects.toThrow(ForbiddenException);
  });

  it("does not let a RotaChat admin report field progress", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.updateWorkOrderStatus(
        "wo_1",
        { status: "paused" },
        { ...user, role: UserRole.Admin },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("does not let a RotaChat admin release a personnel vehicle", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.releaseVehicle("vehicle_1", {
        ...user,
        role: UserRole.Admin,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it("returns available vehicles and excludes vehicles attached to other work", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify([
          { id: "available", status: "available" },
          { id: "attached", status: "assigned", currentWorkOrderId: "wo-1" },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(service.findAvailableVehicles(user)).resolves.toEqual([
      { id: "available", status: "available" },
    ]);
  });

  it("uses the shared database role and scope instead of guessing from the chat role", async () => {
    const databasePrisma = {
      enabled: true,
      client: {
        user: {
          findUnique: jest.fn(async () => ({
            id: user.id,
            email: user.email,
            role: "province_manager",
            rotaPersonnelProfile: {
              id: "profile_1",
              region: { name: "Marmara" },
              province: { name: "İstanbul" },
              siteId: null,
              isGlobalScope: true,
            },
          })),
        },
      },
    } as unknown as PrismaService;
    const service = new OperationsService(
      configService,
      jwtService,
      databasePrisma,
    );

    await expect(service.getContext(user)).resolves.toEqual({
      platformRole: "province_manager",
      canClaim: false,
      personnelId: "profile_1",
      region: "Marmara",
      province: "İstanbul",
      siteId: undefined,
      globalScope: true,
    });
  });

  it("treats superadmin identities as globally scoped without a personnel profile", async () => {
    const databasePrisma = {
      enabled: true,
      client: {
        user: {
          findUnique: jest.fn(async () => ({
            id: user.id,
            email: user.email,
            role: "admin",
            rotaPersonnelProfile: null,
          })),
        },
      },
    } as unknown as PrismaService;
    const service = new OperationsService(
      configService,
      jwtService,
      databasePrisma,
    );

    await expect(
      service.executeSlashCommand("/kimim", { ...user, role: UserRole.Admin }),
    ).resolves.toEqual(
      expect.objectContaining({ lines: ["Kapsam: Tüm coğrafya"] }),
    );
  });

  it("lists only role-appropriate slash commands", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    const commands = await service.getSlashCommands(user);

    expect(commands.map((command) => command.name)).toContain("/kabul");
    expect(commands.map((command) => command.name)).not.toContain("/yonetim");
    expect(commands.map((command) => command.name)).not.toContain("/personel");
  });

  it("returns protected client actions for conversation commands", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.executeSlashCommand("/arsivle", user),
    ).resolves.toEqual(
      expect.objectContaining({
        command: "/arsivle",
        clientAction: "archive",
      }),
    );
    expect(
      (await service.getSlashCommands(user)).map((command) => command.name),
    ).toEqual(expect.arrayContaining(["/ara", "/ozet", "/sohbet-bilgisi"]));
  });

  it("executes a read-only slash command with the caller scope", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "wo_1",
            code: "DEMO-WO-001",
            title: "Saha kontrolü",
            status: "pending",
            province: "İstanbul",
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(service.executeSlashCommand("/isler", user)).resolves.toEqual(
      expect.objectContaining({
        command: "/isler",
        message: "1 iş bulundu.",
        lines: [
          expect.stringContaining("DEMO-WO-001 · Saha kontrolü · Bekliyor"),
        ],
      }),
    );
  });

  it("lists the caller's verified and current qualifications", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: user.id,
          fullName: "Demo Personel",
          email: user.email,
          qualifications: [
            {
              code: "ISG-TEMEL",
              title: "Temel ISG",
              verifiedAt: "2026-08-12T08:00:00.000Z",
            },
            {
              code: "SURESI-DOLAN",
              title: "Suresi dolan belge",
              verifiedAt: "2025-01-01T08:00:00.000Z",
              expiresAt: "2025-02-01T08:00:00.000Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.executeSlashCommand("/yetkinliklerim", user),
    ).resolves.toEqual(
      expect.objectContaining({
        command: "/yetkinliklerim",
        message: "1 geçerli yetkinlik bulundu.",
        lines: ["Temel ISG (ISG-TEMEL)"],
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      `http://rotatakip.test/api/personnel/${user.id}`,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer short-lived-operations-token",
        }),
      }),
    );
  });

  it("rejects management slash commands for personnel", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.executeSlashCommand("/durum DEMO-WO-001 completed", user),
    ).rejects.toThrow(ForbiddenException);
  });

  it("accepts Turkish status names in management commands", async () => {
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "wo_1",
              code: "DEMO-WO-001",
              title: "Saha kontrolü",
              status: "on_site",
              province: "İstanbul",
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "wo_1",
            code: "DEMO-WO-001",
            title: "Saha kontrolü",
            status: "completed",
            province: "İstanbul",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await service.executeSlashCommand("/durum DEMO-WO-001 tamamlandı", {
      ...user,
      role: UserRole.Admin,
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      "http://rotatakip.test/api/work-orders/wo_1/status",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ status: "completed" }),
      }),
    );
  });

  it("blocks advanced slash commands outside the RotaTakip allowlist", async () => {
    const service = new OperationsService(
      configService,
      jwtService,
      prismaService,
    );

    await expect(
      service.executeSlashCommand("/rota GET /auth/login", user),
    ).rejects.toThrow(ForbiddenException);
  });
});
