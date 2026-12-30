import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Server } from 'http';
import { Role } from '../../../shared/domain/enums';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { AccountService } from '../application/account-service';
import { AccountImportError } from '../application/account-import';
import { AccountController } from './account.controller';

describe('account import HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AccountController],
      providers: [
        JwtGuard,
        RoleGuard,
        {
          provide: AuthContextProvider,
          useValue: { getAuthContext: () => ({ user: { id: 'actor' } }) },
        },
        {
          provide: AccountService,
          useValue: {
            importAccounts: () => {
              throw new AccountImportError([
                { row: 2, message: 'Invalid role' },
              ]);
            },
          },
        },
      ],
    })
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: unknown }>().user = {
            id: 'actor',
            role,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalGuards(app.get(JwtGuard), app.get(RoleGuard));
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(
      new ExceptionHandlerFilter(),
      new AppExceptionHandlerFilter(),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  it('rejects non-admin users', async () => {
    role = Role.INSPECTION_OFFICER;
    await request(app.getHttpServer())
      .post('/account/import')
      .send({ rows: [{ username: 'test' }] })
      .expect(403);
  });
  it('returns row errors for invalid imports', async () => {
    role = Role.ADMIN;
    const response = await request(app.getHttpServer())
      .post('/account/import')
      .send({ rows: [{ username: 'test', role: 'invalid' }] })
      .expect(400);
    expect(response.body).toMatchObject({
      success: false,
      error: { errorMessage: 'Dữ liệu nhập không hợp lệ.' },
      errors: [{ row: 2, message: 'Invalid role' }],
    });
  });
});
