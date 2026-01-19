import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  private readonly internalApiKey: string;

  constructor(private configService: ConfigService) {
    this.internalApiKey = this.configService.get<string>('INTERNAL_API_KEY', 'internal-api-key');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-internal-api-key'];

    if (!apiKey || apiKey !== this.internalApiKey) {
      throw new UnauthorizedException('Invalid internal API key');
    }

    return true;
  }
}
