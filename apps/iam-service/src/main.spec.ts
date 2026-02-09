import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './infrastructure/modules/app.module';
import { INestApplication } from '@nestjs/common';

describe('IAM Service - Main Bootstrap', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('deve inicializar a aplicação', () => {
    expect(app).toBeDefined();
  });

  it('deve ter o módulo AppModule carregado', () => {
    expect(app.get(AppModule)).toBeDefined();
  });

  it('deve responder em /health', async () => {
    const response = await app.get('http://localhost:3001/health');
    expect(response).toBeDefined();
  });
});
