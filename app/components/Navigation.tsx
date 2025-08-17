import { Link, Form, useLocation } from "react-router-dom";
import { Bell, MessageSquare, Plus, Search, User, LogOut, Settings, Package, Crown, Sparkles } from "lucide-react";
import { cn } from "~/lib/utils";
import type { User as UserType } from "@prisma/client";
import NotificationCenter from "~/components/NotificationCenter";
import LanguageSwitcher from "~/components/LanguageSwitcher";
import GoldPrices from "~/components/GoldPrices";
import { detectLanguage, getTranslation } from "~/lib/i18n";

interface NavigationProps {
  user: Pick<UserType, "id" | "firstName" | "lastName" | "email" | "role" | "avatar">;
  request?: Request;
  notifications?: any[];
  unreadCount?: number;
}

export function Navigation({ user, request, notifications = [], unreadCount = 0 }: NavigationProps) {
  const location = useLocation();
  
  // Detect language from request or URL
  const currentLanguage = request ? detectLanguage(request) : 'en';
  const t = getTranslation(currentLanguage);

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const navItems = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: Package,
      show: true,
    },
    {
      name: "Products",
      href: "/dashboard/products",
      icon: Package,
      show: true,
    },
    {
      name: "Orders",
      href: "/dashboard/orders",
      icon: Package,
      show: true,
    },
    {
      name: "Messages",
      href: "/dashboard/chats",
      icon: MessageSquare,
      show: true,
    },
    {
      name: "Browse",
      href: "/products",
      icon: Search,
      show: true,
    },
  ];

  return (
    <nav className="golden-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo and Navigation */}
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/dashboard" className="flex items-center space-x-2 text-2xl font-bold text-white hover:text-gold-100 transition-colors duration-200">
                <Crown className="h-8 w-8 text-gold-100" />
                <span className="bg-gradient-to-r from-white to-gold-100 bg-clip-text text-transparent">
                  GoldMarket Qatar
                </span>
                <Sparkles className="h-5 w-5 text-gold-200 animate-pulse" />
              </Link>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
              {navItems
                .filter((item) => item.show)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      className={cn(
                        "inline-flex items-center px-3 pt-1 border-b-2 text-sm font-medium transition-all duration-200",
                        isActive(item.href)
                          ? "border-white text-white bg-white/10 rounded-t-lg"
                          : "border-transparent text-gold-100 hover:border-white/50 hover:text-white hover:bg-white/5 rounded-t-lg"
                      )}
                    >
                      <Icon className="h-4 w-4 mr-2" />
                      {item.name}
                    </Link>
                  );
                })}
            </div>
          </div>

          {/* Right side */}
          <div className="flex items-center space-x-4">
            {/* Add Product Button (for sellers) */}
            {(user.role === "SELLER" || user.role === "ADMIN") && (
              <Link
                to="/dashboard/products/new"
                className="inline-flex items-center px-4 py-2 border border-white/20 text-sm font-medium rounded-lg text-white bg-white/10 hover:bg-white/20 transition-all duration-200 hover:scale-105 hover:shadow-lg"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Link>
            )}

            {/* Live Gold Prices (compact) */}
            <div className="hidden lg:block">
              <GoldPrices unit="gram" compact={true} />
            </div>

            {/* Notifications */}
            <NotificationCenter 
              userId={user.id} 
              initialNotifications={notifications}
              initialUnreadCount={unreadCount}
            />

            {/* Language Switcher */}
            <LanguageSwitcher currentLanguage={currentLanguage} compact={true} />

            {/* Messages */}
            <Link
              to="/dashboard/messages"
              className="p-2 text-gold-100 hover:text-white hover:bg-white/10 rounded-lg transition-all duration-200 relative"
            >
              <MessageSquare className="h-5 w-5" />
            </Link>

            {/* User Menu */}
            <div className="relative group">
              <button className="flex items-center space-x-2 text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-white/50 hover:bg-white/10 p-2 transition-all duration-200">
                <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center border border-white/30">
                  {user.avatar ? (
                    <img
                      className="h-8 w-8 rounded-full"
                      src={user.avatar}
                      alt={`${user.firstName} ${user.lastName}`}
                    />
                  ) : (
                    <span className="text-sm font-medium text-white">
                      {user.firstName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <span className="hidden md:block text-white font-medium">{user.firstName} {user.lastName}</span>
              </button>

              {/* Dropdown Menu */}
              <div className="absolute right-0 mt-2 w-56 rounded-xl shadow-xl bg-white ring-1 ring-gold-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 golden-card">
                <div className="py-2">
                  <div className="px-4 py-3 text-sm border-b border-gold-100 bg-gradient-to-r from-gold-50 to-gold-100">
                    <p className="font-semibold text-neutral-800">{user.firstName} {user.lastName}</p>
                    <p className="text-xs text-neutral-600">{user.email}</p>
                    <div className="flex items-center mt-1">
                      <span className="golden-badge text-xs">{user.role.toLowerCase()}</span>
                    </div>
                  </div>
                  
                  <Link
                    to="/dashboard/profile"
                    className="flex items-center px-4 py-2 text-sm text-neutral-700 hover:bg-gold-50 hover:text-gold-800 transition-colors duration-150"
                  >
                    <User className="h-4 w-4 mr-3 text-gold-600" />
                    Profile
                  </Link>
                  
                  <Link
                    to="/dashboard/settings"
                    className="flex items-center px-4 py-2 text-sm text-neutral-700 hover:bg-gold-50 hover:text-gold-800 transition-colors duration-150"
                  >
                    <Settings className="h-4 w-4 mr-3 text-gold-600" />
                    Settings
                  </Link>
                  
                  {user.role === "ADMIN" && (
                    <>
                      <Link
                        to="/admin"
                        className="flex items-center px-4 py-2 text-sm text-neutral-700 hover:bg-gold-50 hover:text-gold-800 transition-colors duration-150"
                      >
                        <Shield className="h-4 w-4 mr-3 text-gold-600" />
                        Admin Dashboard
                      </Link>
                      <Link
                        to="/admin/kyc"
                        className="flex items-center px-4 py-2 text-sm text-neutral-700 hover:bg-gold-50 hover:text-gold-800 transition-colors duration-150"
                      >
                        <FileCheck className="h-4 w-4 mr-3 text-gold-600" />
                        KYC Management
                      </Link>
                    </>
                  )}
                  
                  <div className="border-t border-gold-100 mt-1 pt-1">
                    <Form method="post" action="/auth/logout">
                      <button
                        type="submit"
                        className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors duration-150"
                      >
                        <LogOut className="h-4 w-4 mr-3" />
                        Sign out
                      </button>
                    </Form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <div className="sm:hidden bg-gradient-to-b from-gold-600 to-gold-700">
        <div className="pt-2 pb-3 space-y-1">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={cn(
                    "flex items-center pl-4 pr-4 py-3 border-l-4 text-base font-medium transition-all duration-200",
                    isActive(item.href)
                      ? "bg-white/20 border-white text-white"
                      : "border-transparent text-gold-100 hover:bg-white/10 hover:border-white/50 hover:text-white"
                  )}
                >
                  <Icon className="h-5 w-5 mr-3" />
                  {item.name}
                </Link>
              );
            })}
        </div>
      </div>
    </nav>
  );
}