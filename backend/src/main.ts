import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // SECURITY: trust proxy agar req.ip akurat di balik Nginx reverse proxy.
  // Tanpa ini, req.ip selalu menampilkan IP internal Docker (172.x.x.x)
  // yang membuat account lockout per-IP dan audit log tidak akurat.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.setGlobalPrefix('api/v1');

  // SECURITY: Helmet dengan konfigurasi eksplisit.
  // contentSecurityPolicy dikonfigurasi untuk mengizinkan resource dari
  // Cloudinary (avatar), Google Fonts, dan self.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
          // SECURITY: connectSrc di-set ke 'self' karena client-side browser
          // tidak melakukan request langsung ke pihak ketiga (seperti Cloudinary
          // atau LLM endpoints). Upload file dan query AI dijembatani/diproses
          // server-side oleh backend API.
          connectSrc: ["'self'"],
          frameSrc: ["'none'"],
          objectSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false, // diperlukan untuk beberapa browser compat
    }),
  );
  app.use(compression());
  app.use(cookieParser());

  // SECURITY: Parse CORS_ORIGIN dan pastikan hanya localhost yang diizinkan di development.
  const rawCorsOrigin = config.get<string>(
    'CORS_ORIGIN',
    'http://localhost:5173',
  );
  const isProd = config.get<string>('NODE_ENV') === 'production';
  const origins = rawCorsOrigin.split(',').map((o) => o.trim());

  if (!isProd) {
    for (const origin of origins) {
      let url: URL;
      try {
        url = new URL(origin);
      } catch (err) {
        throw new Error(
          `Invalid CORS_ORIGIN format: ${origin}. ${err instanceof Error ? err.message : ''}`,
        );
      }
      if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
        throw new Error(
          `Security Exception: Non-localhost CORS origin (${origin}) detected in development environment.`,
        );
      }
    }
  }

  app.enableCors({
    origin: origins.length === 1 ? origins[0] : origins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Konfigurasi OpenAPI / Swagger UI Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('API ASETKITA - Sekretariat DPRD Kota Semarang')
    .setDescription(
      'Dokumentasi resmi RESTful API Sistem Manajemen Aset dan Pelaporan Pemeliharaan Fasilitas Gedung di lingkungan Sekretariat DPRD Kota Semarang.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'Masukkan Access Token JWT (Bearer <token>) di sini',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('Auth', 'Endpoint autentikasi pengguna, manajemen sesi, dan keamanan')
    .addTag('Users', 'Endpoint pengelolaan akun pegawai dan hak akses administratif')
    .addTag('Rooms', 'Endpoint pengelolaan master data ruangan gedung rapat dan komisi')
    .addTag('Assets', 'Endpoint katalog inventaris barang milik daerah dan impor massal Excel')
    .addTag('Asset Transfers', 'Endpoint pengajuan dan persetujuan mutasi aset antar-ruangan')
    .addTag('Reports', 'Endpoint tiket pengaduan kerusakan fasilitas dan analisis prioritas AI Gemini')
    .addTag('Maintenance', 'Endpoint penjadwalan pemeliharaan preventif fasilitas gedung bersama vendor')
    .addTag('Analytics', 'Endpoint metrik statistik dan ringkasan aktivitas dasbor')
    .addTag('Health', 'Endpoint pemantau status kesehatan server')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Dokumentasi API ASETKITA - Sekretariat DPRD Kota Semarang',
  });

  const port = config.get<number>('PORT', 3000);
  await app.listen(port);
}

bootstrap();
