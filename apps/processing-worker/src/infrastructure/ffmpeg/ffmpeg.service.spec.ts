/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Test, TestingModule } from '@nestjs/testing';
import { FFmpegService } from './ffmpeg.service';
import * as fs from 'fs';

// Mock do módulo fs
jest.mock('fs');

// Mock do fluent-ffmpeg
const mockCommand = {
  on: jest.fn().mockReturnThis(),
  output: jest.fn().mockReturnThis(),
  outputOptions: jest.fn().mockReturnThis(),
  run: jest.fn().mockReturnThis(),
};

jest.mock('fluent-ffmpeg', () => {
  const ffmpeg = jest.fn(() => mockCommand);
  // @ts-ignore
  ffmpeg.ffprobe = jest.fn();
  return ffmpeg;
});

const ffmpeg = require('fluent-ffmpeg');

describe('FFmpegService', () => {
  let service: FFmpegService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FFmpegService],
    }).compile();

    service = module.get<FFmpegService>(FFmpegService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('extractFrames', () => {
    it('deve extrair frames e retornar a contagem com sucesso', async () => {
      // Simula o disparo do evento 'end' do ffmpeg
      mockCommand.on.mockImplementation((event, callback) => {
        if (event === 'end') {
          // Pequeno timeout para simular async se necessário ou chamar direto
          callback();
        }
        return mockCommand;
      });

      // Simula a leitura do diretório retornando 3 arquivos .png
      (fs.readdirSync as jest.Mock).mockReturnValue([
        'frame_0001.png',
        'frame_0002.png',
        'frame_0003.png',
        'notes.txt',
      ]);

      const result = await service.extractFrames('video.mp4', 'output/');

      expect(result).toBe(3);
      expect(mockCommand.output).toHaveBeenCalledWith(
        expect.stringContaining('frame_%04d.png'),
      );
      expect(mockCommand.run).toHaveBeenCalled();
    });
  });

  describe('getVideoInfo', () => {
    it('deve retornar metadados do vídeo via ffprobe', async () => {
      const mockMetadata = { format: { duration: 10 } };
      ffmpeg.ffprobe.mockImplementation((path, callback) => {
        callback(null, mockMetadata);
      });

      const result = await service.getVideoInfo('video.mp4');

      expect(result).toEqual(mockMetadata);
      expect(ffmpeg.ffprobe).toHaveBeenCalledWith(
        'video.mp4',
        expect.any(Function),
      );
    });

    it('deve rejeitar se o ffprobe falhar', async () => {
      const error = new Error('Probe failed');
      ffmpeg.ffprobe.mockImplementation((path, callback) => {
        callback(error, null);
      });

      await expect(service.getVideoInfo('video.mp4')).rejects.toThrow(
        'Probe failed',
      );
    });
  });
});
