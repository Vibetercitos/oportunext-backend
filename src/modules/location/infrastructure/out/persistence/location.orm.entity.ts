import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type ValueTransformer,
} from 'typeorm';

/** PostgreSQL returns numeric columns as strings. */
export const coordinateTransformer: ValueTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

const coordinate = (name: string) =>
  Column({
    name,
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: coordinateTransformer,
  });

@Entity('location_departments')
export class DepartmentOrmEntity {
  @PrimaryColumn({
    type: 'char',
    length: 2,
    primaryKeyConstraintName: 'PK_location_departments',
  })
  code: string;

  @Column({ type: 'varchar', length: 80 })
  name: string;
}

@Entity('location_provinces')
export class ProvinceOrmEntity {
  @PrimaryColumn({
    type: 'char',
    length: 4,
    primaryKeyConstraintName: 'PK_location_provinces',
  })
  code: string;

  @Index('IDX_location_provinces_department_code')
  @Column({ name: 'department_code', type: 'char', length: 2 })
  departmentCode: string;

  @ManyToOne(() => DepartmentOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'department_code',
    foreignKeyConstraintName: 'FK_location_provinces_department',
  })
  department?: DepartmentOrmEntity;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @coordinate('latitude')
  latitude: number | null;

  @coordinate('longitude')
  longitude: number | null;
}

@Entity('location_districts')
export class DistrictOrmEntity {
  @PrimaryColumn({
    type: 'char',
    length: 6,
    primaryKeyConstraintName: 'PK_location_districts',
  })
  code: string;

  @Index('IDX_location_districts_province_code')
  @Column({ name: 'province_code', type: 'char', length: 4 })
  provinceCode: string;

  @ManyToOne(() => ProvinceOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'province_code',
    foreignKeyConstraintName: 'FK_location_districts_province',
  })
  province?: ProvinceOrmEntity;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @coordinate('latitude')
  latitude: number | null;

  @coordinate('longitude')
  longitude: number | null;
}
