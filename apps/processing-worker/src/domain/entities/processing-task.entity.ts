export enum ProcessingStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export class ProcessingTask {
  id: string;
  videoId: string;
  userId: string;
  userEmail: string;
  s3Key: string;
  fileName: string;
  status: ProcessingStatus;
  framesCount: number;
  zipKey?: string;
  errorMessage?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;

  constructor(
    id: string,
    videoId: string,
    userId: string,
    userEmail: string,
    s3Key: string,
    fileName: string,
    status: ProcessingStatus = ProcessingStatus.PENDING,
    createdAt: Date = new Date(),
    updatedAt: Date = new Date(),
  ) {
    this.id = id;
    this.videoId = videoId;
    this.userId = userId;
    this.userEmail = userEmail;
    this.s3Key = s3Key;
    this.fileName = fileName;
    this.status = status;
    this.framesCount = 0;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static create(
    id: string,
    videoId: string,
    userId: string,
    userEmail: string,
    s3Key: string,
    fileName: string,
  ): ProcessingTask {
    return new ProcessingTask(
      id,
      videoId,
      userId,
      userEmail,
      s3Key,
      fileName,
      ProcessingStatus.PENDING,
      new Date(),
      new Date(),
    );
  }

  markAsProcessing(): void {
    this.status = ProcessingStatus.PROCESSING;
    this.startedAt = new Date();
    this.updatedAt = new Date();
  }

  markAsCompleted(framesCount: number, zipKey: string): void {
    this.status = ProcessingStatus.COMPLETED;
    this.framesCount = framesCount;
    this.zipKey = zipKey;
    this.completedAt = new Date();
    this.updatedAt = new Date();
  }

  markAsFailed(errorMessage: string): void {
    this.status = ProcessingStatus.FAILED;
    this.errorMessage = errorMessage;
    this.completedAt = new Date();
    this.updatedAt = new Date();
  }
}
