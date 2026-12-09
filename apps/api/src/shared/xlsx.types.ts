export type XlsxCell = string | number | Date | null;

export type XlsxSheet = {
  name: string;
  columns: { header: string; width: number }[];
  rows: XlsxCell[][];
};

export type ZipEntry = { name: string; data: Buffer };
