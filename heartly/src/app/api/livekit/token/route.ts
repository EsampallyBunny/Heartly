
import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Verify the logged-in user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      );
    }

    // Read the requested call ID
    const body = await request.json();
    const callId = body.callId;

    if (typeof callId !== "string") {
      return NextResponse.json(
        { error: "A valid call ID is required." },
        { status: 400 }
      );
    }

    // Verify the user is part of this call
    const { data: call, error: callError } = await supabase
      .from("calls")
      .select("id, caller_id, receiver_id, status")
      .eq("id", callId)
      .maybeSingle();

    if (callError || !call) {
      return NextResponse.json(
        { error: "Call not found or access denied." },
        { status: 404 }
      );
    }

    const isCaller = call.caller_id === user.id;
    const isReceiver = call.receiver_id === user.id;

    if (!isCaller && !isReceiver) {
      return NextResponse.json(
        { error: "You are not a participant in this call." },
        { status: 403 }
      );
    }

    // Caller can join while ringing.
    // Receiver can join after accepting.
    const canJoin =
      call.status === "accepted" ||
      (isCaller && call.status === "ringing");

    if (!canJoin) {
      return NextResponse.json(
        { error: "This call is no longer available to join." },
        { status: 409 }
      );
    }

    // Read private LiveKit credentials on the server only
    const livekitUrl = process.env.LIVEKIT_URL;
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!livekitUrl || !apiKey || !apiSecret) {
      console.error("LiveKit environment variables are missing.");

      return NextResponse.json(
        { error: "Calling service is not configured." },
        { status: 500 }
      );
    }

    const roomName = `heartly-call-${call.id}`;

    const token = new AccessToken(apiKey, apiSecret, {
      identity: user.id,
      ttl: "1h",
    });

    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const jwt = await token.toJwt();

    return NextResponse.json({
      token: jwt,
      serverUrl: livekitUrl,
      roomName,
    });
  } catch (error) {
    console.error("LiveKit token error:", error);

    return NextResponse.json(
      { error: "Unable to prepare the call." },
      { status: 500 }
    );
  }
}
