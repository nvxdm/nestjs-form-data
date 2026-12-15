import { Controller, HttpCode, HttpStatus, INestApplication, Module, Post, Req } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import path from 'path';
import { FileSystemStoredFile, FormDataRequest, MemoryStoredFile, NestjsFormDataModule } from '../src';

@Controller('')
class StorageController {
  @Post('storage')
  @FormDataRequest()
  @HttpCode(HttpStatus.OK)
  storage(@Req() req: any) {
    const file = req.body.file;
    return { storage: file instanceof FileSystemStoredFile ? 'fs' : file instanceof MemoryStoredFile ? 'memory' : 'none' };
  }
}

async function storageUsed(rootModule: any): Promise<string> {
  const moduleFixture = await Test.createTestingModule({ imports: [rootModule] }).compile();
  const app: INestApplication = moduleFixture.createNestApplication();
  await app.init();
  try {
    const res = await request
      .default(app.getHttpServer())
      .post('/storage')
      .attach('file', path.resolve(__dirname, 'test-files', 'file.txt'))
      .expect(200);
    return res.body.storage;
  } finally {
    await app.close();
  }
}

describe('Which configuration the interceptor uses', () => {
  it('uses the defaults when only the plain module is imported', async () => {
    @Module({ imports: [NestjsFormDataModule], controllers: [StorageController] })
    class Root {}
    expect(await storageUsed(Root)).toBe('memory');
  });

  it('uses config() when the plain module is imported in the same module', async () => {
    @Module({
      imports: [NestjsFormDataModule, NestjsFormDataModule.config({ storage: FileSystemStoredFile })],
      controllers: [StorageController],
    })
    class Root {}
    expect(await storageUsed(Root)).toBe('fs');
  });

  it('uses configAsync() when the plain module is imported in the same module', async () => {
    @Module({
      imports: [
        NestjsFormDataModule,
        NestjsFormDataModule.configAsync({ useFactory: () => ({ storage: FileSystemStoredFile }) }),
      ],
      controllers: [StorageController],
    })
    class Root {}
    expect(await storageUsed(Root)).toBe('fs');
  });

  it('uses the global config in a module that imports the plain module', async () => {
    @Module({ imports: [NestjsFormDataModule], controllers: [StorageController] })
    class Feature {}
    @Module({ imports: [NestjsFormDataModule.config({ isGlobal: true, storage: FileSystemStoredFile }), Feature] })
    class Root {}
    expect(await storageUsed(Root)).toBe('fs');
  });

  it('uses the global config in a module that imports nothing', async () => {
    @Module({ controllers: [StorageController] })
    class Feature {}
    @Module({ imports: [NestjsFormDataModule.config({ isGlobal: true, storage: FileSystemStoredFile }), Feature] })
    class Root {}
    expect(await storageUsed(Root)).toBe('fs');
  });
});
