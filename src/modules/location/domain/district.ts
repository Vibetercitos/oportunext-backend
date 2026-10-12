export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface NamedArea {
  code: string;
  name: string;
}

export interface DistrictProps extends NamedArea {
  province: NamedArea;
  department: NamedArea;
  /** Central point of the district; some INEI districts have none. */
  point: GeoPoint | null;
  /** Central point of its province, used when the district has none. */
  provincePoint: GeoPoint | null;
}

/** District of Peru's INEI territorial division (ubigeo). */
export class District {
  private constructor(private readonly props: DistrictProps) {}

  static restore(props: DistrictProps): District {
    return new District({ ...props });
  }

  get code(): string {
    return this.props.code;
  }

  get name(): string {
    return this.props.name;
  }

  get province(): NamedArea {
    return this.props.province;
  }

  get department(): NamedArea {
    return this.props.department;
  }

  /** Point to measure distances from: the district's, or else its province's. */
  referencePoint(): GeoPoint | null {
    return this.props.point ?? this.props.provincePoint;
  }
}
