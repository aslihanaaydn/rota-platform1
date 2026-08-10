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

  it("includes the personnel vehicle alongside available claim options", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify([
          { id: "available", status: "available" },
          { id: "mine", status: "assigned", currentPersonnelId: user.id },
          { id: "other", status: "assigned", currentPersonnelId: "other" },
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
      { id: "mine", status: "assigned", currentPersonnelId: user.id },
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
    });
  });
});
