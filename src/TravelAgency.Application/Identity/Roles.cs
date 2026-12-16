namespace TravelAgency.Application.Identity;

/// <summary>Имена ролей (AspNetRoles).</summary>
public static class Roles
{
    public const string Admin = "Admin";
    public const string Manager = "Manager";
    public const string Client = "Client";
    public const string Partner = "Partner";

    /// <summary>Сотрудники агентства: Admin имеет все права Manager.</summary>
    public const string Staff = Admin + "," + Manager;

    public static readonly string[] All = [Admin, Manager, Client, Partner];
}
