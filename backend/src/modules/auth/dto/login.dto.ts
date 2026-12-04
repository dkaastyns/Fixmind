import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin@asetkita-semarang.local',
    description: 'Alamat email dinas pengguna yang terdaftar',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'Admin123!@#',
    description: 'Kata sandi akun (minimal 8 karakter)',
    minLength: 8,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password!: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Refresh token untuk memperbarui Access Token',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
