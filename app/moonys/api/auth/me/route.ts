import { NextResponse } from "next/server";
import { currentUser } from "@/lib/moonys/dashboard-auth";

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) {
      return NextResponse.json(
        { authenticated: false, user: null, error: "Chưa đăng nhập." },
        { status: 401 },
      );
    }
    return NextResponse.json({
      authenticated: true,
      username: user.username,
      role: user.role,
    });
  } catch {
    return NextResponse.json(
      { authenticated: false, user: null, error: "Chưa đăng nhập." },
      { status: 401 },
    );
  }
}
