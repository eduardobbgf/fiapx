export enum RoleType {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export class Role {
  readonly value: RoleType;

  constructor(role: RoleType = RoleType.USER) {
    if (!Object.values(RoleType).includes(role)) {
      throw new Error(`Role inválida: ${role}`);
    }
    this.value = role;
  }

  isAdmin(): boolean {
    return this.value === RoleType.ADMIN;
  }

  isUser(): boolean {
    return this.value === RoleType.USER;
  }

  equals(other: Role): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
