import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Firestore } from '@google-cloud/firestore';

export const FIRESTORE = Symbol('FIRESTORE');

function normalizeEmulatorHost(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  const withoutProtocol = trimmed.replace(/^https?:\/\//i, '');

  if (withoutProtocol.startsWith('localhost:')) {
    return withoutProtocol.replace(/^localhost:/, '127.0.0.1:');
  }

  if (withoutProtocol.startsWith('[::1]:')) {
    return withoutProtocol.replace(/^\[::1\]:/, '127.0.0.1:');
  }

  return withoutProtocol;
}

@Global()
@Module({
  providers: [
    {
      provide: FIRESTORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Firestore => {
        const projectId = config.get<string>('FIRESTORE_PROJECT_ID', 'miniapp-poc');
        const emulatorHost = normalizeEmulatorHost(
          config.get<string>('FIRESTORE_EMULATOR_HOST', '127.0.0.1:8080'),
        );

        if (emulatorHost) {
          process.env.FIRESTORE_EMULATOR_HOST = emulatorHost;
        }

        return new Firestore({
          projectId,
          ignoreUndefinedProperties: true,
        });
      },
    },
  ],
  exports: [FIRESTORE],
})
export class FirestoreModule {}
