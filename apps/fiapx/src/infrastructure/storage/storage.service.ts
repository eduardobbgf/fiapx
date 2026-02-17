/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/require-await */
import { Injectable } from '@nestjs/common';
import * as AWS from 'aws-sdk';

@Injectable()
export class StorageService {
  private s3: AWS.S3;
  private bucketName: string;

  constructor() {
    this.bucketName = process.env.S3_BUCKET_NAME || 'fiapx-videos';

    this.s3 = new AWS.S3({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      endpoint: process.env.S3_ENDPOINT, // Para MinIO, use http://localhost:9000
      s3ForcePathStyle: true,
      region: process.env.AWS_REGION || 'us-east-1',
    });
  }

  async uploadFile(
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string,
  ): Promise<string> {
    const params = {
      Bucket: this.bucketName,
      Key: `videos/${fileName}`,
      Body: fileBuffer,
      ContentType: mimeType,
    };

    try {
      const result = await this.s3.upload(params).promise();
      return result.Key;
    } catch (error) {
      throw new Error(`Erro ao fazer upload do arquivo: ${error.message}`);
    }
  }

  async deleteFile(fileName: string): Promise<void> {
    const params = {
      Bucket: this.bucketName,
      Key: `videos/${fileName}`,
    };

    try {
      await this.s3.deleteObject(params).promise();
    } catch (error) {
      throw new Error(`Erro ao deletar arquivo: ${error.message}`);
    }
  }

  async getFileUrl(
    fileName: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const params = {
      Bucket: this.bucketName,
      Key: `videos/${fileName}`,
      Expires: expiresIn,
    };

    return this.s3.getSignedUrl('getObject', params);
  }

  async downloadFile(fileName: string): Promise<Buffer> {
    const params = {
      Bucket: this.bucketName,
      Key: `videos/${fileName}`,
    };

    try {
      const result = await this.s3.getObject(params).promise();
      return result.Body as Buffer;
    } catch (error) {
      throw new Error(`Erro ao baixar arquivo: ${error.message}`);
    }
  }
}
