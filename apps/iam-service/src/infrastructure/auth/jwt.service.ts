import { Injectable } from '@nestjs/common';
import { JwtService as NestJwtService } from '@nestjs/jwt';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class JwtTokenService {
  constructor(private readonly jwtService: NestJwtService) {}

  sign(payload: JwtPayload): string {
    return this.jwtService.sign(payload);
  }

  verify(token: string): JwtPayload {
    return this.jwtService.verify(token);
  }

  decode(token: string): JwtPayload {
    return this.jwtService.decode(token);
  }

  getExpirationTime(): number {
    const expiresIn = process.env.JWT_EXPIRATION || '24h';

    // Converter para segundos
    if (expiresIn.includes('h')) {
      return parseInt(expiresIn) * 3600;
    }
    if (expiresIn.includes('m')) {
      return parseInt(expiresIn) * 60;
    }
    if (expiresIn.includes('s')) {
      return parseInt(expiresIn);
    }

    return 86400; // 24 horas padrão
  }
}
