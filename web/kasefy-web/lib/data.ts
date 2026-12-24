import { toCaseRecord } from "./mappers";
import type { CaseRecord } from "./types";
import { createClient } from "@/utils/supabase/server";

export async function listOpenCases(kind: CaseRecord["kind"]): Promise<CaseRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_open_cases", { p_kind: kind });
  if (error || !Array.isArray(data)) return [];
  return data.map((item) => toCaseRecord(item as Record<string, unknown>));
}

export async function getPublicCase(number: string): Promise<CaseRecord | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_case", { p_number: number });
  if (!data) return null;
  return toCaseRecord(data as Record<string, unknown>);
}

export async function getMyCase(number: string): Promise<CaseRecord | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_my_case", { p_number: number });
  if (!data) return null;
  return toCaseRecord(data as Record<string, unknown>);
}
