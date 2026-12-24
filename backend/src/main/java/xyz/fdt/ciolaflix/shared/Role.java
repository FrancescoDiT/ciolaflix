package xyz.fdt.ciolaflix.shared;

/** From the least to the most powerful. */
public enum Role {
    USER, ADMIN, SUPERADMIN;

    /** Accounts are created and managed only by whoever has a higher role, so never by themselves. */
    public boolean canManage(Role other) {
        return compareTo(other) > 0;
    }
}
