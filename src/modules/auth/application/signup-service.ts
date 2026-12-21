import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import type { UserAuthRepository } from "../../../core/auth/user-auth-repository.interface";
import type { JwtAuthProvider } from "../../../core/auth/providers/jwt-auth-provider";
import type { PlatformProvider } from "../../../core/platform";
import type { Session } from "../../../core/auth";

export interface SignupInput {
  readonly tenantName: string;
  readonly displayName?: string;
  readonly email: string;
  readonly password: string;
}

export class SignupService {
  constructor(
    private readonly users: UserAuthRepository,
    private readonly jwt: JwtAuthProvider,
    private readonly platform: PlatformProvider,
  ) {}

  async signup(input: SignupInput, options?: { bootstrap?: boolean }): Promise<Result<Session>> {
    try {
      const bootstrap = Boolean(options?.bootstrap);
      const userCount = await this.users.countUsers();
      if (bootstrap) {
        if (userCount > 0) throw AppError.conflict("This workspace is already bootstrapped.");
      } else if (this.platform.getEnv("ALLOW_PUBLIC_SIGNUP") !== "true" && process.env.ALLOW_PUBLIC_SIGNUP !== "true") {
        throw AppError.forbidden("Public signup is closed. Ask a workspace owner for an invitation.");
      }

      const tenantName = input.tenantName.trim();
      const email = input.email.trim().toLowerCase();
      const displayName = input.displayName?.trim() || email;
      if (!tenantName || !email || !input.password) {
        throw AppError.validation("Workspace name, email, and password are required.");
      }
      if (input.password.length < 8) {
        throw AppError.validation("Password must be at least 8 characters.");
      }
      if (await this.users.findByEmail(email)) {
        throw AppError.conflict("An account with this email already exists. Sign in instead.");
      }

      const passwordHash = await this.jwt.hashPassword(input.password);
      const account = await this.users.createOwnerAccount({
        tenantId: crypto.randomUUID(),
        tenantName,
        userId: crypto.randomUUID(),
        email,
        passwordHash,
        displayName,
        grantPlatformAdmin: userCount === 0,
      });
      return ok(await this.jwt.issueSession(account));
    } catch (error) {
      return err(error instanceof AppError ? error : AppError.database("Could not create the workspace", error));
    }
  }
}
