import {
  ForbiddenException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AuthenticatedUser } from "../auth/authenticated-user.interface";
import { UserRole } from "../users/user-role.enum";
import {
  ClaimRotaWorkOrder,
  RotaVehicle,
  RotaWorkOrder,
} from "./operations.types";

@Injectable()
export class OperationsService {
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.baseUrl = this.configService
      .get<string>("ROTATAKIP_API_URL", "http://localhost:3100/api")
      .replace(/\/$/, "");
  }

  findPendingWorkOrders(user: AuthenticatedUser) {
    return this.request<RotaWorkOrder[]>("/work-orders/pending", user);
  }

  findAvailableVehicles(user: AuthenticatedUser) {
    return this.request<RotaVehicle[]>("/vehicles?status=available", user);
  }

  claimWorkOrder(
    workOrderId: string,
    input: ClaimRotaWorkOrder,
    user: AuthenticatedUser,
  ) {
    if (user.role !== UserRole.User) {
      throw new ForbiddenException("Only personnel accounts can accept work");
    }

    return this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrderId)}/claim`,
      user,
      {
        method: "POST",
        body: JSON.stringify({ vehicleId: input.vehicleId }),
      },
    );
  }

  private async request<T>(
    path: string,
    user: AuthenticatedUser,
    init: RequestInit = {},
  ): Promise<T> {
    const accessToken = await this.createRotaTakipToken(user);

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          ...init.headers,
        },
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new ServiceUnavailableException(
        "RotaTakip service is currently unavailable",
      );
    }

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = Array.isArray(payload?.message)
        ? payload.message.join(" ")
        : payload?.message || "RotaTakip request failed";
      throw new HttpException(message, response.status);
    }

    return payload as T;
  }

  private createRotaTakipToken(user: AuthenticatedUser) {
    const isAdmin = user.role === UserRole.Admin;
    const region = this.configService.get<string>(
      "ROTATAKIP_DEFAULT_REGION",
      "Marmara",
    );
    const province = this.configService.get<string>(
      "ROTATAKIP_DEFAULT_PROVINCE",
      "İstanbul",
    );

    return this.jwtService.signAsync(
      {
        id: user.id,
        email: user.email,
        role: isAdmin ? "superadmin" : "personnel",
        personnelId: isAdmin ? undefined : user.id,
        region: isAdmin ? undefined : region,
        province: isAdmin ? undefined : province,
      },
      { expiresIn: "5m" },
    );
  }
}
