/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { StorageService } from './storage.service';
import * as AWS from 'aws-sdk';

// Mock do S3
jest.mock('aws-sdk', () => {
  const mS3 = {
    upload: jest.fn().mockReturnThis(),
    deleteObject: jest.fn().mockReturnThis(),
    getObject: jest.fn().mockReturnThis(),
    getSignedUrl: jest.fn(),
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
    // Recupera a instância mockada criada pelo jest.mock
    s3Mock = new AWS.S3();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    it('deve fazer upload de um arquivo e retornar a Key', async () => {
      const mockResult = { Key: 'videos/test.mp4' };
      s3Mock.promise.mockResolvedValueOnce(mockResult);

      const result = await service.uploadFile(
        Buffer.from('video data'),
        'test.mp4',
        'video/mp4',
      );

      expect(s3Mock.upload).toHaveBeenCalledWith(
        expect.objectContaining({
          Key: 'videos/test.mp4',
          ContentType: 'video/mp4',
        }),
      );
      expect(result).toBe('videos/test.mp4');
    });

    it('deve lançar erro se o upload falhar', async () => {
      s3Mock.promise.mockRejectedValueOnce(new Error('S3 Error'));

      await expect(
        service.uploadFile(Buffer.from(''), 'err.mp4', 'video/mp4'),
      ).rejects.toThrow('Erro ao fazer upload do arquivo: S3 Error');
    });
  });

  describe('deleteFile', () => {
    it('deve chamar deleteObject com os parâmetros corretos', async () => {
      s3Mock.promise.mockResolvedValueOnce({});

      await service.deleteFile('test.mp4');

      expect(s3Mock.deleteObject).toHaveBeenCalledWith({
        Bucket: 'fiapx-videos',
        Key: 'videos/test.mp4',
      });
    });
  });

  describe('getFileUrl', () => {
    it('deve gerar uma URL assinada', async () => {
      const mockUrl = 'http://s3.signed.url';
      s3Mock.getSignedUrl.mockReturnValue(mockUrl);

      const result = await service.getFileUrl('test.mp4');

      expect(s3Mock.getSignedUrl).toHaveBeenCalledWith(
        'getObject',
        expect.objectContaining({
          Key: 'videos/test.mp4',
        }),
      );
      expect(result).toBe(mockUrl);
    });
  });

  describe('downloadFile', () => {
    it('deve retornar o buffer do arquivo', async () => {
      const mockBuffer = Buffer.from('video contents');
      s3Mock.promise.mockResolvedValueOnce({ Body: mockBuffer });

      const result = await service.downloadFile('test.mp4');

      expect(result).toEqual(mockBuffer);
      expect(s3Mock.getObject).toHaveBeenCalledWith(
        expect.objectContaining({
          Key: 'videos/test.mp4',
        }),
      );
    });
  });
});
