import { Test, TestingModule } from '@nestjs/testing';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(async () => {
    // Definimos o segredo no ambiente para o construtor da estratégia
    process.env.JWT_SECRET = 'test-secret';

    const module: TestingModule = await Test.createTestingModule({
      providers: [JwtStrategy],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
  });

  it('deve estar definida', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate', () => {
    it('deve extrair e retornar os dados do usuário a partir do payload do JWT', () => {
      const payload = {
        sub: 'user-uuid-123',
        email: 'dev@example.com',
        role: 'ADMIN',
        iat: 123456789,
        exp: 123456789,
      };

      const result = strategy.validate(payload);

      expect(result).toEqual({
        userId: 'user-uuid-123',
        email: 'dev@example.com',
        role: 'ADMIN',
      });
    });

    it('deve mapear corretamente o campo sub para userId', () => {
      const payload = { sub: 'abc', email: 'test@test.com', role: 'USER' };

      const result = strategy.validate(payload);

      expect(result.userId).toBe('abc');
      expect(result).toHaveProperty('email');
      expect(result).toHaveProperty('role');
    });
  });
});
