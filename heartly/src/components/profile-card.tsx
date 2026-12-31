
import { Heart, X, MapPin } from "lucide-react";

type ProfileCardProps = {
  name: string;
  age: number;
  city: string;
  image: string;
  bio: string;
  tags: string[];
  variant?: "large" | "small";
  onLike?: () => void;
  onPass?: () => void;
  busy?: boolean;
};

export function ProfileCard({
  name,
  age,
  city,
  image,
  bio,
  tags,
  variant = "large",
  onLike,
  onPass,
  busy = false,
}: ProfileCardProps) {
  return (
    <article
      className={`profile-card ${
        variant === "small" ? "profile-card-small" : ""
      }`}
    >
      <div
        className="profile-photo"
        style={{
          backgroundImage: `linear-gradient(180deg, transparent 45%, rgba(15,20,18,.83)), url("${image}")`,
        }}
      >
        <span className="online-pill">
          <i /> Active recently
        </span>

        <div className="photo-caption">
          <div>
            <h2>{name}, {age}</h2>
            <p><MapPin size={14} />{city}</p>
          </div>
          <span className="verified">✓</span>
        </div>
      </div>

      <div className="profile-info">
        <p>{bio}</p>

        <div className="tag-row">
          {tags.map((tag) => (
            <span className="tag" key={tag}>{tag}</span>
          ))}
        </div>

        {variant === "large" && (
          <div className="card-actions">
            <button
              type="button"
              className="pass-button"
              aria-label="Pass"
              disabled={busy}
              onClick={onPass}
            >
              <X />
            </button>

            <button
              type="button"
              className="like-button"
              aria-label="Like"
              disabled={busy}
              onClick={onLike}
            >
              <Heart fill="currentColor" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
