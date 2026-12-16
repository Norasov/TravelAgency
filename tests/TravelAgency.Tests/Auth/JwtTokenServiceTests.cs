using System.Security.Claims;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Identity;
using TravelAgency.Infrastructure.Identity;
using TravelAgency.Infrastructure.Options;

namespace TravelAgency.Tests.Auth;

public class JwtTokenServiceTests
{
    private static readonly DateTime Now = new(2026, 12, 17, 8, 0, 0, DateTimeKind.Utc);
    private readonly JwtOptions _options = new() { Key = new string('k', 40), ExpirationHours = 8 };

    private sealed class FixedClock : IDateTimeProvider
    {
        public DateTime UtcNow => Now;
        public DateOnly Today => DateOnly.FromDateTime(Now);
        public DateOnly ToLocalDate(DateTime utc) => DateOnly.FromDateTime(utc);
        public DateTime ToUtc(DateOnly localDate) => localDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
    }

    [Fact]
    public async Task Token_lives_8_hours_and_carries_required_claims()
    {
        var service = new JwtTokenService(Options.Create(_options), new FixedClock());
        var user = new AppUser { Id = Guid.NewGuid(), FullName = "Каримова Нигина", Email = "m@travelagency.tj", IsActive = true, SecurityStamp = "s1" };

        var result = service.CreateToken(user, [Roles.Manager], [new Claim(AppClaims.ClientId, "x")]);

        Assert.Equal(Now.AddHours(8), result.ExpiresAt);
        var validation = await new JsonWebTokenHandler().ValidateTokenAsync(result.Token, new TokenValidationParameters
        {
            ValidIssuer = _options.Issuer,
            ValidAudience = _options.Audience,
            IssuerSigningKey = JwtTokenService.SigningKey(_options.Key),
            ValidateLifetime = false
        });
        Assert.True(validation.IsValid);
        var claims = validation.ClaimsIdentity.Claims.ToList();
        Assert.Contains(claims, c => c.Type == ClaimTypes.NameIdentifier && c.Value == user.Id.ToString());
        Assert.Contains(claims, c => c.Type == ClaimTypes.Name && c.Value == user.FullName);
        Assert.Contains(claims, c => c.Type == ClaimTypes.Email && c.Value == user.Email);
        Assert.Contains(claims, c => c.Type == ClaimTypes.Role && c.Value == Roles.Manager);
        Assert.Contains(claims, c => c.Type == AppClaims.IsActive && c.Value == "true");
        Assert.Equal(SecurityAlgorithms.HmacSha256, new JsonWebToken(result.Token).Alg);
    }

    [Fact]
    public async Task Token_signed_with_other_key_is_rejected()
    {
        var service = new JwtTokenService(Options.Create(_options), new FixedClock());
        var token = service.CreateToken(new AppUser { Id = Guid.NewGuid(), Email = "a@b.tj" }, [Roles.Client], []).Token;

        var validation = await new JsonWebTokenHandler().ValidateTokenAsync(token, new TokenValidationParameters
        {
            ValidIssuer = _options.Issuer,
            ValidAudience = _options.Audience,
            IssuerSigningKey = JwtTokenService.SigningKey(new string('z', 40)),
            ValidateLifetime = false
        });
        Assert.False(validation.IsValid);
    }
}
