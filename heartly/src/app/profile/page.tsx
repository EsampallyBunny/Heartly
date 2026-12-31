"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/client";
import {
  Camera,
  CheckCircle2,
  Edit3,
  LoaderCircle,
  MapPin,
  UserRound,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";

type Profile = {
  full_name: string;
  date_of_birth: string;
  gender: string;
  interested_in: string;
  city: string;
  bio: string;
  interests: string[];
  avatar_url: string;
};

const emptyProfile: Profile = {
  full_name: "",
  date_of_birth: "",
  gender: "",
  interested_in: "",
  city: "",
  bio: "",
  interests: [],
  avatar_url: "",
};

const interestOptions = [
  "Music",
  "Travel",
  "Cooking",
  "Photography",
  "Movies",
  "Fitness",
  "Reading",
  "Art",
  "Gaming",
  "Nature",
  "Dancing",
  "Sports",
];

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  if (error && typeof error === "object") {
    const item = error as Record<string, unknown>;

    return [
      item.message,
      item.code ? `Code: ${item.code}` : "",
      item.details,
      item.hint,
    ]
      .filter(Boolean)
      .map(String)
      .join(" | ") || JSON.stringify(error);
  }

  return String(error);
}

function isAdult(date: string) {
  if (!date) return false;

  const birth = new Date(`${date}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return false;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();

  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() < birth.getDate())
  ) {
    age--;
  }

  return age >= 18;
}

function calculateAge(date: string) {
  if (!date) return null;

  const birth = new Date(`${date}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();

  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() < birth.getDate())
  ) {
    age--;
  }

  return age;
}

function isProfileComplete(profile: Profile) {
  return Boolean(
    profile.full_name.trim() &&
      profile.date_of_birth &&
      isAdult(profile.date_of_birth) &&
      profile.gender &&
      profile.interested_in &&
      profile.city.trim() &&
      profile.bio.trim() &&
      profile.interests.length > 0 &&
      profile.avatar_url
  );
}

// Creates a new image containing only the selected crop area.
async function createCroppedImage(
  imageSrc: string,
  pixelCrop: Area,
  fileName: string
): Promise<File> {
  const image = new Image();
  image.src = imageSrc;

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Could not load the selected image."));
  });

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Your browser could not process this image.");
  }

  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  context.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error("Could not create the cropped image."));
        }
      },
      "image/jpeg",
      0.92
    );
  });

  const cleanName = fileName.replace(/\.[^/.]+$/, "") || "profile-photo";

  return new File([blob], `${cleanName}-cropped.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}

export default function ProfilePage() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [userId, setUserId] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Cropper state
  const [cropOpen, setCropOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState("");
  const [originalFileName, setOriginalFileName] = useState("profile-photo.jpg");
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] =
    useState<Area | null>(null);
  const [processingCrop, setProcessingCrop] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          router.replace("/login");
          return;
        }

        if (active) setUserId(user.id);

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!active) return;

        const loadedProfile: Profile = {
          full_name:
            data?.full_name || user.user_metadata?.full_name || "",
          date_of_birth:
            data?.date_of_birth ||
            user.user_metadata?.date_of_birth ||
            "",
          gender: data?.gender || "",
          interested_in: data?.interested_in || "",
          city: data?.city || "",
          bio: data?.bio || "",
          interests: data?.interests || [],
          avatar_url: data?.avatar_url || "",
        };

        setProfile(loadedProfile);
        setEditing(!isProfileComplete(loadedProfile));
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }

    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // Clean up the temporary original image used by the cropper.
  useEffect(() => {
    return () => {
      if (imageToCrop) URL.revokeObjectURL(imageToCrop);
    };
  }, [imageToCrop]);

  function updateField(field: keyof Profile, value: string) {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function toggleInterest(interest: string) {
    setProfile((previous) => ({
      ...previous,
      interests: previous.interests.includes(interest)
        ? previous.interests.filter((item) => item !== interest)
        : [...previous.interests, interest],
    }));
  }

  function handlePhotoSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    // Allow selecting the same file again later.
    event.target.value = "";

    if (!file) return;

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be smaller than 5 MB.");
      return;
    }

    setError("");

    const temporaryUrl = URL.createObjectURL(file);

    setOriginalFileName(file.name);
    setImageToCrop(temporaryUrl);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setCropOpen(true);
  }

  function handleCropComplete(
    _croppedArea: Area,
    croppedPixels: Area
  ) {
    setCroppedAreaPixels(croppedPixels);
  }

  async function confirmCrop() {
    if (!imageToCrop || !croppedAreaPixels) {
      setError("Please adjust your photo before continuing.");
      return;
    }

    setProcessingCrop(true);
    setError("");

    try {
      const croppedFile = await createCroppedImage(
        imageToCrop,
        croppedAreaPixels,
        originalFileName
      );

      setPhoto(croppedFile);
      setCropOpen(false);
      setImageToCrop("");
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setProcessingCrop(false);
    }
  }

  function closeCropper() {
    if (processingCrop) return;

    setCropOpen(false);
    setImageToCrop("");
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
  }

  function cancelEditing() {
    setError("");
    setMessage("");
    setPhoto(null);
    setEditing(false);
    router.refresh();
    window.location.reload();
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!userId) {
      setError("Please log in again.");
      return;
    }

    if (
      !profile.full_name.trim() ||
      !profile.date_of_birth ||
      !profile.gender ||
      !profile.interested_in ||
      !profile.city.trim() ||
      !profile.bio.trim() ||
      profile.interests.length === 0 ||
      (!profile.avatar_url && !photo)
    ) {
      setError("Please complete all profile details and upload a photo.");
      return;
    }

    if (!isAdult(profile.date_of_birth)) {
      setError("Heartly is only for people aged 18 and above.");
      return;
    }

    if (profile.bio.length > 500) {
      setError("Your bio must be 500 characters or less.");
      return;
    }

    setSaving(true);
    let currentStep = "Checking your account";

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in again.");

      if (user.id !== userId) {
        throw new Error("Account changed. Refresh and try again.");
      }

      let avatarUrl = profile.avatar_url;

      if (photo) {
        currentStep = "Uploading profile photo";

        const filePath = `${user.id}/${Date.now()}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from("profile-photos")
          .upload(filePath, photo, {
            upsert: false,
            contentType: "image/jpeg",
          });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from("profile-photos")
          .getPublicUrl(filePath);

        avatarUrl = data.publicUrl;
      }

      const profileData = {
        full_name: profile.full_name.trim(),
        date_of_birth: profile.date_of_birth,
        gender: profile.gender,
        interested_in: profile.interested_in,
        city: profile.city.trim(),
        bio: profile.bio.trim(),
        interests: profile.interests,
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString(),
      };

      currentStep = "Checking existing profile";

      const {
        data: existingProfile,
        error: checkError,
      } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existingProfile) {
        currentStep = "Updating profile";

        const { error: updateError } = await supabase
          .from("profiles")
          .update(profileData)
          .eq("id", user.id);

        if (updateError) throw updateError;
      } else {
        currentStep = "Creating profile";

        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: user.id,
            ...profileData,
          });

        if (insertError) throw insertError;
      }

      currentStep = "Updating account";

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          full_name: profile.full_name.trim(),
          date_of_birth: profile.date_of_birth,
        },
      });

      if (metadataError) throw metadataError;

      const savedProfile = {
        ...profile,
        avatar_url: avatarUrl,
      };

      setProfile(savedProfile);
      setPhoto(null);
      setPhotoPreview("");
      setMessage("Your profile has been saved successfully.");
      setEditing(false);
      router.refresh();
    } catch (err) {
      console.error("Heartly profile save failed:", {
        step: currentStep,
        error: err,
      });

      setError(`${currentStep}: ${getErrorMessage(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const completed = [
    profile.full_name.trim(),
    profile.date_of_birth,
    profile.gender,
    profile.interested_in,
    profile.city.trim(),
    profile.bio.trim(),
    profile.interests.length > 0,
    profile.avatar_url || photo,
  ].filter(Boolean).length;

  const percentage = Math.round((completed / 8) * 100);
  const age = calculateAge(profile.date_of_birth);

  if (loading) {
    return (
      <AppShell active="My profile">
        <div className="page-heading">
          <h1>Loading your profile...</h1>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell active="My profile">
      <div
        className="page-heading"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div className="eyebrow-text">LET THEM GET TO KNOW YOU</div>
          <h1>Your profile</h1>
          <p>Your profile is your introduction. Make it feel like you.</p>
        </div>

        {!editing && (
          <button
            type="button"
            className="button button-dark"
            onClick={() => {
              setError("");
              setMessage("");
              setEditing(true);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
            }}
          >
            <Edit3 size={17} />
            Edit profile
          </button>
        )}
      </div>

      {message && !editing && (
        <p style={{ color: "#315d4b", marginBottom: 18 }}>
          <CheckCircle2
            size={17}
            style={{ verticalAlign: "middle", marginRight: 6 }}
          />
          {message}
        </p>
      )}

      {!editing ? (
        <div
          className="form-card"
          style={{
            maxWidth: 760,
            overflow: "hidden",
            padding: 0,
          }}
        >
          <div
            style={{
              position: "relative",
              height: 390,
              background: "#e9eee8",
            }}
          >
            <img
              src={profile.avatar_url}
              alt={profile.full_name}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />

            <div
              style={{
                position: "absolute",
                inset: "auto 0 0",
                padding: "65px 28px 25px",
                color: "white",
                background:
                  "linear-gradient(transparent, rgba(0,0,0,.75))",
              }}
            >
              <h2 style={{ fontSize: 30, margin: 0 }}>
                {profile.full_name}
                {age !== null ? `, ${age}` : ""}
              </h2>

              <p style={{ margin: "9px 0 0" }}>
                <MapPin
                  size={17}
                  style={{ verticalAlign: "middle", marginRight: 5 }}
                />
                {profile.city}
              </p>
            </div>
          </div>

          <div style={{ padding: 28 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#315d4b",
                marginBottom: 17,
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={17} />
              Profile completed
            </div>

            <h3 style={{ marginBottom: 10 }}>About me</h3>
            <p style={{ color: "#777f79", lineHeight: 1.8 }}>
              {profile.bio}
            </p>

            <h3 style={{ marginTop: 25, marginBottom: 12 }}>
              My interests
            </h3>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
              {profile.interests.map((interest) => (
                <span
                  key={interest}
                  style={{
                    padding: "9px 16px",
                    borderRadius: 30,
                    background: "#eef2eb",
                    color: "#536b5b",
                    fontSize: 13,
                  }}
                >
                  {interest}
                </span>
              ))}
            </div>

            <div
              style={{
                borderTop: "1px solid #eee",
                marginTop: 25,
                paddingTop: 20,
                color: "#788078",
                fontSize: 14,
                lineHeight: 2,
              }}
            >
              <div>Gender: {profile.gender}</div>
              <div>Interested in: {profile.interested_in}</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="form-card">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 24,
            }}
          >
            <div>
              <h2 style={{ margin: 0 }}>
                {isProfileComplete(profile)
                  ? "Edit your profile"
                  : "Complete your profile"}
              </h2>
              <p className="form-note">
                {percentage}% completed · {8 - completed} details pending
              </p>
            </div>

            {isProfileComplete(profile) && (
              <button
                type="button"
                onClick={cancelEditing}
                aria-label="Cancel editing"
                style={{
                  border: "1px solid #ddd",
                  borderRadius: "50%",
                  width: 38,
                  height: 38,
                  background: "white",
                  cursor: "pointer",
                }}
              >
                <X size={17} />
              </button>
            )}
          </div>

          <div
            style={{
              height: 7,
              background: "#e9eee8",
              borderRadius: 20,
              overflow: "hidden",
              marginBottom: 25,
            }}
          >
            <div
              style={{
                width: `${percentage}%`,
                height: "100%",
                background: "#315d4b",
              }}
            />
          </div>

          <form onSubmit={saveProfile}>
            <div className="field">
              <span>Profile photo *</span>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  flexWrap: "wrap",
                  marginTop: 12,
                }}
              >
                <div
                  style={{
                    width: 105,
                    height: 105,
                    flexShrink: 0,
                    borderRadius: "50%",
                    overflow: "hidden",
                    background: "#edf1e9",
                    display: "grid",
                    placeItems: "center",
                    border: "2px solid #dce6dc",
                  }}
                >
                  {photoPreview || profile.avatar_url ? (
                    <img
                      src={photoPreview || profile.avatar_url}
                      alt="Profile preview"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <UserRound size={38} color="#315d4b" />
                  )}
                </div>

                <div>
                  <label
                    className="button button-dark"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      cursor: "pointer",
                    }}
                  >
                    <Camera size={17} />
                    {photo || profile.avatar_url
                      ? "Change photo"
                      : "Upload photo"}

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      onChange={handlePhotoSelection}
                    />
                  </label>

                  <p className="form-note" style={{ marginTop: 9 }}>
                    You can crop and adjust your photo before uploading.
                  </p>
                </div>
              </div>

              <p className="form-note">
                JPG, PNG or WebP. Maximum 5 MB.
              </p>
            </div>

            <label className="field">
              <span>Display name *</span>
              <input
                value={profile.full_name}
                onChange={(e) =>
                  updateField("full_name", e.target.value)
                }
                placeholder="Your name"
                required
              />
            </label>

            <label className="field">
              <span>Date of birth *</span>
              <input
                type="date"
                value={profile.date_of_birth}
                onChange={(e) =>
                  updateField("date_of_birth", e.target.value)
                }
                required
              />
            </label>

            <label className="field">
              <span>Gender *</span>
              <select
                value={profile.gender}
                onChange={(e) =>
                  updateField("gender", e.target.value)
                }
                required
              >
                <option value="">Select your gender</option>
                <option value="Woman">Woman</option>
                <option value="Man">Man</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">
                  Prefer not to say
                </option>
              </select>
            </label>

            <label className="field">
              <span>Interested in *</span>
              <select
                value={profile.interested_in}
                onChange={(e) =>
                  updateField("interested_in", e.target.value)
                }
                required
              >
                <option value="">Select preference</option>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="Everyone">Everyone</option>
              </select>
            </label>

            <label className="field">
              <span>City *</span>
              <input
                value={profile.city}
                onChange={(e) =>
                  updateField("city", e.target.value)
                }
                placeholder="Your city"
                required
              />
            </label>

            <label className="field">
              <span>About you *</span>
              <textarea
                rows={4}
                maxLength={500}
                value={profile.bio}
                onChange={(e) =>
                  updateField("bio", e.target.value)
                }
                placeholder="A few things you'd love someone to know..."
                required
              />
              <small>{profile.bio.length}/500</small>
            </label>

            <div className="field">
              <span>Interests *</span>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 9,
                  marginTop: 12,
                }}
              >
                {interestOptions.map((interest) => {
                  const selected =
                    profile.interests.includes(interest);

                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => toggleInterest(interest)}
                      style={{
                        border: "1px solid #d9e1d8",
                        borderRadius: 30,
                        padding: "9px 15px",
                        background: selected ? "#315d4b" : "white",
                        color: selected ? "white" : "#35443b",
                        cursor: "pointer",
                      }}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button
              className="button button-dark"
              type="submit"
              disabled={saving}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving ? (
                <>
                  <LoaderCircle size={17} />
                  Saving...
                </>
              ) : (
                "Save profile"
              )}
            </button>
          </form>
        </div>
      )}

      {/* Photo crop and adjustment dialog */}
      {cropOpen && imageToCrop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-dialog-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 24, 18, 0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 520,
              background: "#fff",
              borderRadius: 20,
              overflow: "hidden",
              boxShadow: "0 20px 70px rgba(0,0,0,.3)",
            }}
          >
            <div
              style={{
                padding: "18px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottom: "1px solid #edf0ec",
              }}
            >
              <div>
                <h2
                  id="crop-dialog-title"
                  style={{ margin: 0, fontSize: 19, color: "#26382d" }}
                >
                  Adjust your photo
                </h2>
                <p
                  style={{
                    margin: "5px 0 0",
                    color: "#7a847d",
                    fontSize: 13,
                  }}
                >
                  Move and zoom to get the perfect picture.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCropper}
                disabled={processingCrop}
                aria-label="Close photo editor"
                style={{
                  width: 36,
                  height: 36,
                  border: "1px solid #e4e8e3",
                  borderRadius: "50%",
                  background: "#fff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                position: "relative",
                width: "100%",
                height: "min(65vw, 360px)",
                minHeight: 250,
                background: "#151915",
              }}
            >
              <Cropper
                image={imageToCrop}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid
                objectFit="contain"
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
              />
            </div>

            <div style={{ padding: "20px 22px 22px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#35443b",
                  }}
                >
                  Zoom
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setCrop({ x: 0, y: 0 });
                    setZoom(1);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    border: 0,
                    background: "transparent",
                    color: "#315d4b",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  <RotateCcw size={14} />
                  Reset
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <ZoomOut size={18} color="#718078" />

                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  onChange={(event) =>
                    setZoom(Number(event.target.value))
                  }
                  aria-label="Zoom photo"
                  style={{
                    flex: 1,
                    accentColor: "#315d4b",
                    cursor: "pointer",
                  }}
                />

                <ZoomIn size={18} color="#718078" />
              </div>

              <p
                style={{
                  color: "#849087",
                  fontSize: 12,
                  textAlign: "center",
                  margin: "12px 0 18px",
                }}
              >
                Drag the photo to adjust its position. The circle shows
                how your profile picture will appear.
              </p>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  onClick={closeCropper}
                  disabled={processingCrop}
                  style={{
                    flex: 1,
                    minHeight: 46,
                    border: "1px solid #dce4dc",
                    borderRadius: 10,
                    background: "#fff",
                    color: "#35443b",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={confirmCrop}
                  disabled={processingCrop || !croppedAreaPixels}
                  className="button button-dark"
                  style={{
                    flex: 1.5,
                    minHeight: 46,
                    display: "inline-flex",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 8,
                    cursor: processingCrop ? "not-allowed" : "pointer",
                  }}
                >
                  {processingCrop ? (
                    <>
                      <LoaderCircle size={17} />
                      Preparing...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={17} />
                      Use this photo
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}