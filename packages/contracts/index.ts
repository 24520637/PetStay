import { z } from 'zod';

export const roles = ['CUSTOMER', 'RECEPTION', 'CARE', 'MANAGER', 'ADMIN'] as const;
export type Role = typeof roles[number];
export const staffRoles = ['RECEPTION', 'CARE', 'MANAGER', 'ADMIN'] as const;
export const text = z.string().trim().min(1).max(500);
export const optionalText = z.string().trim().max(500).default('');
export const id = z.number().int().positive().safe();
export const money = z.number().int().min(0).max(100_000_000_000);
export const positiveMoney = money.min(1);
export const verified = z.literal(true);
export const species = z.enum(['DOG', 'CAT']);
export const date = z.iso.date();
export const outcome = z.enum(['SUCCESS', 'FAIL']);
export const account = z.strictObject({
  name: text, email: z.email().max(254).transform(value => value.toLowerCase()),
  phone: z.string().trim().min(3).max(32), password: z.string().min(10).max(128)
});
export const credentials = z.strictObject({
  email: z.string().trim().max(254).transform(value => value.toLowerCase()), password: z.string().max(128)
});
export const pet = z.strictObject({name:text,species,grams:id.max(150000),feeding:text,notes:optionalText,emergencyPhone:z.string().trim().min(3).max(32),active:z.boolean().optional()});
export const booking = z.strictObject({petId:id,typeId:id,arrival:date,departure:date,expectedRate:positiveMoney,acceptedPolicy:verified});
export interface User {id:number;name:string;role:Role}
