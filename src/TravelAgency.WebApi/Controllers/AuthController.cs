using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Auth;
using TravelAgency.Application.Features.Partners;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Регистрация, вход и сброс пароля.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/auth")]
public class AuthController(IAuthService auth, IClientService clients) : ApiControllerBase
{
    /// <summary>Регистрация клиента: учётная запись с ролью Client и карточка клиента. Возвращает JWT.</summary>
    [HttpPost("register")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<AuthResultDto>>> Register(RegisterDto dto, CancellationToken ct) =>
        Reply(await auth.RegisterAsync(dto, ct));

    /// <summary>
    /// Регистрация партнёра (гид, турфирма, хозяин гостевого дома): роль Partner и анкета со статусом Pending.
    /// Admin получает письмо. Туры и дома можно добавлять после одобрения и повторного входа.
    /// </summary>
    [HttpPost("register-partner")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<AuthResultDto>>> RegisterPartner(RegisterPartnerDto dto, CancellationToken ct) =>
        Reply(await auth.RegisterPartnerAsync(dto, ct));

    /// <summary>Вход по email и паролю: JWT на 8 часов и срок его действия. После 5 ошибок — блокировка на 15 минут.</summary>
    [HttpPost("login")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<GenericResponse<AuthResultDto>>> Login(LoginDto dto, CancellationToken ct) =>
        Reply(await auth.LoginAsync(dto, ct));

    /// <summary>Письмо со ссылкой сброса пароля. Ответ всегда одинаковый.</summary>
    [HttpPost("forgot-password")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse>> ForgotPassword(ForgotPasswordDto dto, CancellationToken ct) =>
        Reply(await auth.ForgotPasswordAsync(dto, ct));

    /// <summary>Новый пароль по токену из письма. Неверный или просроченный токен — 400.</summary>
    [HttpPost("reset-password")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse>> ResetPassword(ResetPasswordDto dto, CancellationToken ct) =>
        Reply(await auth.ResetPasswordAsync(dto, ct));

    /// <summary>Текущий пользователь и его роли.</summary>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<GenericResponse<CurrentUserDto>>> Me(CancellationToken ct) =>
        Reply(await auth.GetMeAsync(ct));

    /// <summary>Собственные ФИО, телефон, язык писем и валюта ориентировочных цен.</summary>
    [Authorize(Roles = Roles.Client + "," + Roles.Partner)]
    [HttpPut("me")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<CurrentUserDto>>> UpdateMe(UpdateMyProfileDto dto, CancellationToken ct) =>
        Reply(await auth.UpdateMeAsync(dto, ct));

    /// <summary>Смена пароля вошедшего пользователя с проверкой текущего пароля.</summary>
    [Authorize]
    [HttpPost("change-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse>> ChangePassword(ChangePasswordDto dto, CancellationToken ct) =>
        Reply(await auth.ChangePasswordAsync(dto, ct));

    /// <summary>
    /// Язык писем (ru / en) и валюта ориентировочных цен (TJS, USD, RUB, EUR) клиента. Карточка — из токена.
    /// Без DisplayCurrency валюта показа выбирается по языку запроса: en → USD, ru → TJS.
    /// </summary>
    [Authorize(Roles = Roles.Client)]
    [HttpPut("me/preferences")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<Application.Features.Clients.ClientPreferencesDto>>> UpdatePreferences(
        Application.Features.Clients.ClientPreferencesDto dto, CancellationToken ct) =>
        Reply(await clients.UpdatePreferencesAsync(dto, ct));
}
