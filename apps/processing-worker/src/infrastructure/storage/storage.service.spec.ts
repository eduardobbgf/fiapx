/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { StorageService } from './storage.service';
import * as AWS from 'aws-sdk';

// Mock do AWS SDK v2
jest.mock('aws-sdk', () => {
  const mS3 = {
    getObject: jest.fn().mockReturnThis(),
    upload: jest.fn().mockReturnThis(),
    deleteObject: jest.fn().mockReturnThis(),
    promise: jest.fn(),
  };
  return { S3: jest.fn(() => mS3) };
});

describe('StorageService', () => {
  let service: StorageService;
  let s3Mock: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StorageService],
    }).compile();

    service = module.get<StorageService>(StorageService);
    s3Mock = new AWS.S3();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('downloadFile', () => {
    it('deve baixar um arquivo e retornar seu buffer', async () => {
      const mockBuffer = Buffer.from('test-data');
      s3Mock.promise.mockResolvedValueOnce({ Body: mockBuffer });

      const result = await service.downloadFile('videos/video.mp4');

      expect(s3Mock.getObject).toHaveBeenCalledWith({
        Bucket: 'fiapx-videos',
        Key: 'videos/video.mp4',
      });
      expect(result).toEqual(mockBuffer);
    });

    it('deve lançar erro amigável quando o download falhar', async () => {
      s3Mock.promise.mockRejectedValueOnce(new Error('AWS Error'));

      await expect(service.downloadFile('any-key')).rejects.toThrow(
        'Erro ao baixar arquivo: AWS Error',
      );
    });
  });

  describe('uploadFile', () => {
    it('deve fazer upload para o prefixo processed/ e retornar a key', async () => {
      const mockKey = 'processed/frames.zip';
      s3Mock.promise.mockResolvedValueOnce({ Key: mockKey });

      const result = await service.uploadFile(
        Buffer.from('zip-content'),
        'frames.zip',
        'application/zip',
      );

      expect(s3Mock.upload).toHaveBeenCalledWith({
        Bucket: 'fiapx-videos',
        Key: 'processed/frames.zip',
        Body: expect.any(Buffer),
        ContentType: 'application/zip',
      });
      expect(result).toBe(mockKey);
    });

    it('deve lançar erro amigável quando o upload falhar', async () => {
      s3Mock.promise.mockRejectedValueOnce(new Error('Upload Failed'));

      await expect(
        service.uploadFile(Buffer.from(''), 'f.zip', 'app/zip'),
      ).rejects.toThrow('Erro ao fazer upload do arquivo: Upload Failed');
    });
  });

  describe('deleteFile', () => {
    it('deve chamar deleteObject com os parâmetros corretos', async () => {
      s3Mock.promise.mockResolvedValueOnce({});

      await service.deleteFile('processed/old.zip');

      expect(s3Mock.deleteObject).toHaveBeenCalledWith({
        Bucket: 'fiapx-videos',
        Key: 'processed/old.zip',
      });
    });

    it('deve lançar erro amigável quando a deleção falhar', async () => {
      s3Mock.promise.mockRejectedValueOnce(new Error('Delete Error'));

      await expect(service.deleteFile('key')).rejects.toThrow(
        'Erro ao deletar arquivo: Delete Error',
      );
    });
  });
});
