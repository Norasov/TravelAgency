using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Auth;
using TravelAgency.Application.Features.Users;

namespace TravelAgency.Application.Abstractions.Services;

public interface IAuthService
{
    Task<GenericResponse<AuthResultDto>> RegisterAsync(RegisterDto dto, CancellationToken ct);
    Task<GenericResponse<AuthResultDto>> LoginAsync(LoginDto dto, CancellationToken ct);
    Task<GenericResponse> ForgotPasswordAsync(ForgotPasswordDto dto, CancellationToken ct);
    Task<GenericResponse> ResetPasswordAsync(ResetPasswordDto dto, CancellationToken ct);
    Task<GenericResponse<CurrentUserDto>> GetMeAsync(CancellationToken ct);
}

public interface IUserService
{
    Task<PagedResponse<UserDto>> GetListAsync(UserFilter filter, CancellationToken ct);
    Task<GenericResponse<UserDto>> CreateStaffAsync(CreateStaffDto dto, CancellationToken ct);
    Task<GenericResponse<UserDto>> SetStatusAsync(Guid id, UpdateUserStatusDto dto, CancellationToken ct);
}
