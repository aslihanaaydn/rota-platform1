export interface CreateSiteInput {
  code: string;
  mapPinCode: string;
  name: string;
  address: string;
  region: string;
  regionCode?: string;
  province: string;
  provinceCode?: string;
  latitude: number;
  longitude: number;
}

export type UpdateSiteInput = Partial<CreateSiteInput>;
