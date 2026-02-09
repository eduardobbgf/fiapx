/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/require-await */
import * as bcrypt from 'bcrypt';

export class User {
  id: string;
  email: string;
  hashedPassword: string;
  role: 'USER' | 'ADMIN';
  createdAt: Date;
  updatedAt: Date;

  constructor(
    id: string,
    email: string,
    hashedPassword: string,
    role: 'USER' | 'ADMIN' = 'USER',
    createdAt: Date = new Date(),
    updatedAt: Date = new Date(),
  ) {
    this.id = id;
    this.email = email;
    this.hashedPassword = hashedPassword;
    this.role = role;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  async comparePassword(plainPassword: string): Promise<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    return bcrypt.compare(plainPassword, this.hashedPassword);
  }

  static async create(
    id: string,
    email: string,
    plainPassword: string,
    role: 'USER' | 'ADMIN' = 'USER',
  ): Promise<User> {
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    return new User(id, email, hashedPassword, role, new Date(), new Date());
  }
}
