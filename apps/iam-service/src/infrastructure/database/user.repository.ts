import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../domain/entities/user.entity';
import { UserSchema } from './user.schema';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserSchema)
    private readonly typeormRepository: Repository<UserSchema>,
  ) {}

  async save(user: User): Promise<User> {
    const userSchema = this.typeormRepository.create({
      id: user.id,
      email: user.email,
      hashedPassword: user.hashedPassword,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });

    const savedUserSchema = await this.typeormRepository.save(userSchema);
    return this.toDomainEntity(savedUserSchema);
  }

  async findByEmail(email: string): Promise<User | null> {
    const userSchema = await this.typeormRepository.findOne({
      where: { email },
    });

    if (!userSchema) {
      return null;
    }

    return this.toDomainEntity(userSchema);
  }

  async findById(id: string): Promise<User | null> {
    const userSchema = await this.typeormRepository.findOne({
      where: { id },
    });

    if (!userSchema) {
      return null;
    }

    return this.toDomainEntity(userSchema);
  }

  private toDomainEntity(userSchema: UserSchema): User {
    return new User(
      userSchema.id,
      userSchema.email,
      userSchema.hashedPassword,
      userSchema.role,
      userSchema.createdAt,
      userSchema.updatedAt,
    );
  }
}
