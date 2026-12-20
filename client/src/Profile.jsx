import React, {useState, useRef, useEffect} from "react";
import {UserRound, LogOut, Camera, Pencil, X} from "lucide-react";
import "./profile.css";

const KEY = "cvs-profile-v1";
const YEAR = 365 * 24 * 60 * 60 * 1000;

function readProfile() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!p || p.expires <= Date.now()) {
      localStorage.removeItem(KEY);
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export default function Profile() {
  const [profile, setProfile] = useState(readProfile);
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const file = useRef(null);
  const root = useRef(null);

  useEffect(() => {
    function close(e) {
      if (!root.current?.contains(e.target)) setMenu(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  function edit() {
    setName(profile?.name || "");
    setPhoto(profile?.photo || "");
    setError("");
    setMenu(false);
    setEditing(true);
  }

  function upload(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Choose an image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext("2d");
        const size = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width-size)/2,
          (img.height-size)/2, size, size, 0, 0, 256, 256);
        setPhoto(canvas.toDataURL("image/jpeg", 0.8));
        setError("");
      };
      img.onerror = () => setError("Unable to open image.");
      img.src = reader.result;
    };
    reader.readAsDataURL(f);
  }

  function save(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Enter your name.");
      return;
    }
    const p = {
      name: name.trim().slice(0, 60),
      photo,
      expires: Date.now() + YEAR
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(p));
      setProfile(p);
      setEditing(false);
      setError("");
    } catch {
      setError("Browser storage is full.");
    }
  }

  function logout() {
    localStorage.removeItem(KEY);
    setProfile(null);
    setMenu(false);
  }

  return <div className="profile-root" ref={root}>
    <button className="profile-avatar"
      aria-label="Open profile"
      onClick={() => setMenu(!menu)}>
      {profile?.photo
        ? <img src={profile.photo} alt="Profile"/>
        : <UserRound size={20}/>}
    </button>

    {menu && <div className="profile-menu">
      <strong>{profile?.name || "Guest profile"}</strong>
      <small>{profile ? "Local profile" : "Create your profile"}</small>
      <button onClick={edit}>
        <Pencil size={16}/> {profile ? "Edit profile" : "Create profile"}
      </button>
      {profile && <button onClick={logout}>
        <LogOut size={16}/> Log out
      </button>}
    </div>}

    {editing && <div className="profile-overlay"
      onClick={() => setEditing(false)}>
      <form className="profile-dialog" onSubmit={save}
        onClick={e => e.stopPropagation()}>
        <div className="profile-heading">
          <strong>My profile</strong>
          <button type="button" onClick={() => setEditing(false)}>
            <X size={20}/>
          </button>
        </div>
        <button type="button" className="profile-photo"
          onClick={() => file.current?.click()}>
          {photo ? <img src={photo} alt="Preview"/> : <UserRound size={30}/>}
          <Camera className="profile-camera" size={18}/>
        </button>
        <input ref={file} type="file" accept="image/*"
          hidden onChange={upload}/>
        <label>Display name
          <input value={name} maxLength={60}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"/>
        </label>
        {error && <p role="alert">{error}</p>}
        <small>Saved in this browser for up to one year.</small>
        <button className="profile-save" type="submit">
          Save profile
        </button>
      </form>
    </div>}
  </div>;
}
