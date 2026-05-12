export interface Professional {
  id: string;
  name: string;
  role: string;
  specialty: string;
  hospital: string;
}

export type ExtractedProfessional = Omit<Professional, 'id' | 'hospital'>;
