import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.redirect(
    "https://github.com/LuchykTaras/TravelBook/releases/latest/download/TravelBook_FINAL.zip",
    307,
  );
}
