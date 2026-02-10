export enum VideoStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export class Video {
  id: string;
  userId: string;
  userEmail: string;
  fileName: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  s3Key: string;
  status: VideoStatus;
  processedZipKey?: string;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;

  constructor(
    id: string,
    userId: string,
    userEmail: string,
    fileName: string,
    originalFileName: string,
    fileSize: number,
    mimeType: string,
    s3Key: string,
    status: VideoStatus = VideoStatus.PENDING,
    createdAt: Date = new Date(),
    updatedAt: Date = new Date(),
  ) {
    this.id = id;
    this.userId = userId;
    this.userEmail = userEmail;
    this.fileName = fileName;
    this.originalFileName = originalFileName;
    this.fileSize = fileSize;
    this.mimeType = mimeType;
    this.s3Key = s3Key;
    this.status = status;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static create(
    id: string,
    userId: string,
    userEmail: string,
    fileName: string,
    originalFileName: string,
    fileSize: number,
    mimeType: string,
    s3Key: string,
  ): Video {
    return new Video(
      id,
      userId,
      userEmail,
      fileName,
      originalFileName,
      fileSize,
      mimeType,
      s3Key,
      VideoStatus.PENDING,
      new Date(),
      new Date(),
    );
  }

  markAsProcessing(): void {
    this.status = VideoStatus.PROCESSING;
    this.updatedAt = new Date();
  }

  markAsCompleted(processedZipKey: string): void {
    this.status = VideoStatus.COMPLETED;
    this.processedZipKey = processedZipKey;
    this.updatedAt = new Date();
  }

  markAsFailed(errorMessage: string): void {
    this.status = VideoStatus.FAILED;
    this.errorMessage = errorMessage;
    this.updatedAt = new Date();
  }
}
