export function isOwner(email?: string | null) { return !!email && !!process.env.OWNER_EMAIL && email.toLowerCase() === process.env.OWNER_EMAIL.toLowerCase(); }
