import {
  type FactoryProvider,
  type InjectionToken,
  Module,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocationPort } from './application/ports/location.port.js';
import { LocationRepositoryPort } from './application/ports/location.repository.port.js';
import {
  ListDepartments,
  ListDistricts,
  ListProvinces,
  LocationDirectory,
} from './application/use-cases/location.use-cases.js';
import { LocationController } from './infrastructure/in/http/location.controller.js';
import {
  DepartmentOrmEntity,
  DistrictOrmEntity,
  ProvinceOrmEntity,
} from './infrastructure/out/persistence/location.orm.entity.js';
import { TypeOrmLocationRepository } from './infrastructure/out/persistence/typeorm-location.repository.js';

function useCase<T>(
  type: new (...args: any[]) => T,
  inject: InjectionToken[],
): FactoryProvider<T> {
  return {
    provide: type,
    useFactory: (...deps: unknown[]) => new type(...deps),
    inject,
  };
}

/**
 * INEI territorial division (ubigeo) as reference data. Exports LocationPort,
 * the only way other modules read it.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      DepartmentOrmEntity,
      ProvinceOrmEntity,
      DistrictOrmEntity,
    ]),
  ],
  controllers: [LocationController],
  providers: [
    { provide: LocationRepositoryPort, useClass: TypeOrmLocationRepository },
    useCase(ListDepartments, [LocationRepositoryPort]),
    useCase(ListProvinces, [LocationRepositoryPort]),
    useCase(ListDistricts, [LocationRepositoryPort]),
    {
      provide: LocationPort,
      useFactory: (repository: LocationRepositoryPort) =>
        new LocationDirectory(repository),
      inject: [LocationRepositoryPort],
    },
  ],
  exports: [LocationPort],
})
export class LocationModule {}
