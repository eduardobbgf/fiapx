import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthGuard } from '@nestjs/passport';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [JwtAuthGuard],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
  });

  it('deve estar definido', () => {
    expect(guard).toBeDefined();
  });

  it('deve herdar de AuthGuard("jwt")', () => {
    expect(guard).toBeInstanceOf(AuthGuard('jwt'));
  });
});
