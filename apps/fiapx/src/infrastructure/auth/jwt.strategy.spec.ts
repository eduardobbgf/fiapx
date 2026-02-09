import { JwtStrategy, JwtPayload } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(() => {
    strategy = new JwtStrategy();
  });

  it('deve ser definido', () => {
    expect(strategy).toBeDefined();
  });

  it('deve validar payload JWT corretamente', () => {
    const payload: JwtPayload = {
      sub: 'user-123',
      email: 'test@example.com',
      role: 'USER',
    };

    const result = strategy.validate(payload);

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
    expect(result.email).toBe('test@example.com');
    expect(result.role).toBe('USER');
  });

  it('deve retornar objeto com userId, email e role', () => {
    const payload: JwtPayload = {
      sub: 'admin-456',
      email: 'admin@example.com',
      role: 'ADMIN',
    };

    const result = strategy.validate(payload);

    expect(result).toHaveProperty('userId');
    expect(result).toHaveProperty('email');
    expect(result).toHaveProperty('role');
  });

  it('deve mapear sub para userId', () => {
    const payload: JwtPayload = {
      sub: 'mapped-user-id',
      email: 'mapped@example.com',
      role: 'USER',
    };

    const result = strategy.validate(payload);

    expect(result.userId).toBe(payload.sub);
  });

  it('deve preservar email do payload', () => {
    const email = 'preserved@example.com';
    const payload: JwtPayload = {
      sub: 'user-789',
      email,
      role: 'USER',
    };

    const result = strategy.validate(payload);

    expect(result.email).toBe(email);
  });

  it('deve preservar role do payload', () => {
    const role = 'ADMIN';
    const payload: JwtPayload = {
      sub: 'user-999',
      email: 'admin@example.com',
      role,
    };

    const result = strategy.validate(payload);

    expect(result.role).toBe(role);
  });
});
