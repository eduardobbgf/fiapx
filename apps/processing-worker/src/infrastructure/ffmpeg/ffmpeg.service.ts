import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ffmpeg = require('fluent-ffmpeg');

@Injectable()
export class FFmpegService {
  constructor() {
    // Configurar caminho do ffmpeg se necessário
    // ffmpeg.setFfmpegPath('/usr/bin/ffmpeg');
  }

  async extractFrames(videoPath: string, outputDir: string): Promise<number> {
    return new Promise((resolve, reject) => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        const command = ffmpeg(videoPath);

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        command
          .on('filenames', (filenames: string[]) => {
            console.log(`📸 Frames a extrair: ${filenames.join(', ')}`);
          })
          .on('end', () => {
            // Contar frames extraídos
            try {
              const files = fs.readdirSync(outputDir);
              const frameCount = files.filter((f) => f.endsWith('.png')).length;
              console.log(`✅ Extração concluída: ${frameCount} frames`);
              resolve(frameCount);
            } catch (error) {
              const errorMessage =
                error instanceof Error ? error.message : String(error);
              reject(new Error(`Erro ao contar frames: ${errorMessage}`));
            }
          })
          .on('error', (err: Error) => {
            console.error(`❌ Erro ao extrair frames: ${err.message}`);
            reject(err);
          })
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
          .output(path.join(outputDir, 'frame_%04d.png'))
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
          .outputOptions('-vf', 'fps=1')
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
          .run();
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        reject(new Error(`Erro ao inicializar FFmpeg: ${errorMessage}`));
      }
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getVideoInfo(videoPath: string): Promise<any> {
    return new Promise((resolve, reject) => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        ffmpeg.ffprobe(videoPath, (err: Error | null, metadata: any) => {
          if (err) {
            reject(err);
          } else {
            resolve(metadata);
          }
        });
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        reject(
          new Error(`Erro ao obter informações do vídeo: ${errorMessage}`),
        );
      }
    });
  }
}
