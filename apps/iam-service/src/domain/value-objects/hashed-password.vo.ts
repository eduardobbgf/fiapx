/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import * as bcrypt from 'bcrypt';

export class HashedPassword {
  readonly value: string;

  constructor(hashedValue: string) {
    this.value = hashedValue;
  }

  async compare(plainPassword: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, this.value);
  }

  static async create(plainPassword: string): Promise<HashedPassword> {
    if (plainPassword.length < 8) {
      throw new Error('Senha deve ter no mínimo 8 caracteres');
    }

    if (plainPassword.length > 128) {
      throw new Error('Senha muito longa');
    }

    const hashedValue = await bcrypt.hash(plainPassword, 10);
    return new HashedPassword(hashedValue);
  }

  toString(): string {
    return this.value;
  }
}
