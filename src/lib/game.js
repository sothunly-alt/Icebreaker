import { guestDb } from "./supabase.js";

export async function joinGame(deviceId, playerName, answers) {
  if (!guestDb) throw new Error("NOT_CONFIGURED");
  const { data, error } = await guestDb.rpc("join_game", {
    p_device_id: deviceId,
    p_player_name: playerName,
    p_answers: answers,
  });
  if (error) throw error;
  return data;
}

export async function submitBingo(deviceId, squares) {
  if (!guestDb) throw new Error("NOT_CONFIGURED");
  const { data, error } = await guestDb.rpc("submit_bingo", {
    p_device_id: deviceId,
    p_squares: squares,
  });
  if (error) throw error;
  return data;
}

export async function loadParticipants() {
  if (!guestDb) throw new Error("NOT_CONFIGURED");
  const { data, error } = await guestDb
    .from("players")
    .select("id, player_name, created_at")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
