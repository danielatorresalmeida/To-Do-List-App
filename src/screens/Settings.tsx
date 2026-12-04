import React, { useState } from "react";
import { HiChevronLeft, HiChevronRight, HiOutlineUser, HiOutlineChatBubbleLeftRight, HiOutlineLightBulb, HiOutlineDocumentText, HiArrowRightOnRectangle } from "react-icons/hi2";
import { Link, useNavigate } from "react-router-dom";
import { signOut } from "../services/auth";
import TabBar from "../components/TabBar";

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const handleLogout = async () => {
    setLeaving(true); setLogoutError(false);
    try { await signOut(); navigate("/sign-in", { replace: true }); }
    catch { setLogoutError(true); setLeaving(false); }
  };
  const items = [
    { label: "Profile", icon: HiOutlineUser },
    { label: "Conversations", icon: HiOutlineChatBubbleLeftRight },
    { label: "Projects", icon: HiOutlineLightBulb },
    { label: "Terms and Policies", icon: HiOutlineDocumentText }
  ];

  return (
    <div className="screen settings">
      <div className="settings__header">
        <Link to="/home" className="icon-link" aria-label="Back">
          <HiChevronLeft />
        </Link>
        <h2>Settings</h2>
      </div>

      <div className="settings__list">
        {items.map((item) => (
          <button key={item.label} type="button" className="settings__item">
            <span className="settings__icon">
              <item.icon />
            </span>
            <span>{item.label}</span>
            <HiChevronRight />
          </button>
        ))}
      </div>

      <button type="button" className="logout-btn" disabled={leaving} onClick={handleLogout}>
        <HiArrowRightOnRectangle />
        {leaving ? "Signing out..." : "Logout"}
      </button>
      {logoutError ? <p role="alert">Unable to sign out. Please try again.</p> : null}

      <TabBar />
    </div>
  );
};

export default Settings;
