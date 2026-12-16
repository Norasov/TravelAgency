using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Identity;
using TravelAgency.Infrastructure.Options;

namespace TravelAgency.Infrastructure.Identity;

/// <summary>JWT с claims NameIdentifier, Name, Email, Role, IsActive (+ ClientId), подпись HmacSha256 (9.1).</summary>
public class JwtTokenService(IOptions<JwtOptions> options, IDateTimeProvider clock) : IJwtTokenService
{
    public const string SecurityStampClaim = "AspNet.Identity.SecurityStamp";

    private readonly JwtOptions _options = options.Value;

    public TokenResult CreateToken(AppUser user, IEnumerable<string> roles, IEnumerable<Claim> extraClaims)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Email, user.Email ?? string.Empty),
            new(AppClaims.IsActive, user.IsActive ? "true" : "false"),
            new(SecurityStampClaim, user.SecurityStamp ?? string.Empty)
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        claims.AddRange(extraClaims);

        var now = clock.UtcNow;
        var expires = now.AddHours(_options.ExpirationHours);
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now,
            NotBefore = now,
            Expires = expires,
            SigningCredentials = new SigningCredentials(SigningKey(_options.Key), SecurityAlgorithms.HmacSha256)
        };
        return new TokenResult(new JsonWebTokenHandler().CreateToken(descriptor), expires);
    }

    public static SymmetricSecurityKey SigningKey(string key) => new(Encoding.UTF8.GetBytes(key));
}
