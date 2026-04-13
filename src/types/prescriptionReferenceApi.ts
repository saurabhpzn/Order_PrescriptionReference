/** API payload when OData returns entities but none map to table rows. */
export type PrescriptionMappingHint = {
  rawCount: number;
  firstEntityPropertyNames: string[];
  message: string;
};
