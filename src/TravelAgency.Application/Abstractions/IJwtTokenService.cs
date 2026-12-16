using System.Security.Claims;
using TravelAgency.Application.Identity;

namespace TravelAgency.Application.Abstractions;

public record TokenResult(string Token, DateTime ExpiresAt);

/// <summary>Выдаёт JWT (HmacSha256) на Jwt:ExpirationHours часов (ФТ-1.2).</summary>
public interface IJwtTokenService
{
    TokenResult CreateToken(AppUser user, IEnumerable<string> roles, IEnumerable<Claim> extraClaims);
}
