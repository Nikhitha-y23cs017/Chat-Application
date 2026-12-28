export default function Avatar({ user, dot }) {
  return (
    <span className="relative inline-block h-10 w-10 shrink-0">
      {user.profileImage
        ? <img src={user.profileImage} alt="" className="h-10 w-10 rounded-full" />
        : <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-200 font-bold text-emerald-900">{user.name[0].toUpperCase()}</span>}
      {dot && user.isOnline && <span title="Online" className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />}
    </span>
  );
}
