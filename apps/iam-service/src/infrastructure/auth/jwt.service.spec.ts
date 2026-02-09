/* eslint-disable @typescript-eslint/no-unused-vars */
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import { JwtTokenService } from './jwt.service';

describe('JwtTokenService', () => {
  let service: JwtTokenService;
  let nestJwtService: NestJwtService;

  const mockNestJwtService = {
    sign: jest.fn().mockReturnValue('token-gerado'),
    verify: jest.fn().mockReturnValue({ sub: '1' }),
    decode: jest.fn().mockReturnValue({ sub: '1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtTokenService,
        { provide: NestJwtService, useValue: mockNestJwtService },
      ],
    }).compile();

    service = module.get<JwtTokenService>(JwtTokenService);
    nestJwtService = module.get<NestJwtService>(NestJwtService);
  });

  describe('sign, verify, decode', () => {
    it('deve chamar os métodos do NestJwtService corretamente', () => {
      const payload = { sub: '1', email: 'a@a.com', role: 'USER' };

      expect(service.sign(payload)).toBe('token-gerado');
      expect(service.verify('token')).toEqual({ sub: '1' });
      expect(service.decode('token')).toEqual({ sub: '1' });
    });
  });

  describe('getExpirationTime', () => {
    const originalEnv = process.env;

    beforeEach(() => {
      jest.resetModules();
      process.env = { ...originalEnv };
    });

    afterAll(() => {
      process.env = originalEnv;
    });

    it('deve converter horas (h) para segundos corretamente', () => {
      process.env.JWT_EXPIRATION = '2h';
      expect(service.getExpirationTime()).toBe(7200);
    });

    it('deve converter minutos (m) para segundos corretamente', () => {
      process.env.JWT_EXPIRATION = '30m';
      expect(service.getExpirationTime()).toBe(1800);
    });

    it('deve retornar segundos (s) puros', () => {
      process.env.JWT_EXPIRATION = '500s';
      expect(service.getExpirationTime()).toBe(500);
    });

    it('deve retornar 86400 (24h) como padrão se o env estiver vazio', () => {
      delete process.env.JWT_EXPIRATION;
      expect(service.getExpirationTime()).toBe(86400);
    });
  });
});
