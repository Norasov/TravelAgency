using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Auth;
using TravelAgency.Application.Features.Users;

namespace TravelAgency.Application.Abstractions.Services;

public interface IAuthService
{
    Task<GenericResponse<AuthResultDto>> RegisterAsync(RegisterDto dto, CancellationToken ct);
    Task<GenericResponse<AuthResultDto>> RegisterPartnerAsync(Features.Partners.RegisterPartnerDto dto, CancellationToken ct);
    Task<GenericResponse<AuthResultDto>> LoginAsync(LoginDto dto, CancellationToken ct);
    Task<GenericResponse> ForgotPasswordAsync(ForgotPasswordDto dto, CancellationToken ct);
    Task<GenericResponse> ResetPasswordAsync(ResetPasswordDto dto, CancellationToken ct);
    Task<GenericResponse<CurrentUserDto>> GetMeAsync(CancellationToken ct);
    Task<GenericResponse<CurrentUserDto>> UpdateMeAsync(UpdateMyProfileDto dto, CancellationToken ct);
    Task<GenericResponse> ChangePasswordAsync(ChangePasswordDto dto, CancellationToken ct);
}

public interface IUserService
{
    Task<PagedResponse<UserDto>> GetListAsync(UserFilter filter, CancellationToken ct);
    Task<GenericResponse<UserDto>> CreateStaffAsync(CreateStaffDto dto, CancellationToken ct);
    Task<GenericResponse<UserDto>> SetStatusAsync(Guid id, UpdateUserStatusDto dto, CancellationToken ct);
}

/// <summary>Партнёры (12.2, 12.8).</summary>
public interface IPartnerService
{
    Task<(Domain.Entities.Partner? Partner, List<string> Errors)> PrepareNewAsync(Features.Partners.RegisterPartnerDto dto, CancellationToken ct);
    Task<PagedResponse<Features.Partners.PartnerDto>> GetListAsync(Features.Partners.PartnerFilter filter, CancellationToken ct);
    Task<GenericResponse<Features.Partners.PartnerDto>> ChangeStatusAsync(Guid id, Features.Partners.ChangePartnerStatusDto dto, CancellationToken ct);
    Task<GenericResponse<Features.Partners.PartnerDto>> GetMeAsync(CancellationToken ct);
    Task<GenericResponse<Features.Partners.PublicPartnerDto>> GetPublicAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<Features.Partners.PartnerDto>> UpdateMeAsync(Features.Partners.UpdatePartnerProfileDto dto, CancellationToken ct);
    Task<PagedResponse<Features.Partners.PartnerBookingDto>> GetMyBookingsAsync(Features.Partners.PartnerBookingFilter filter, CancellationToken ct);
}
