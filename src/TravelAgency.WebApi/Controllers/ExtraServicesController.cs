using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.ExtraServices;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Дополнительные услуги.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/extra-services")]
public class ExtraServicesController(IExtraServiceService service)
    : DictionaryControllerBase<ExtraServiceListItemDto, ExtraServiceDto, CreateExtraServiceDto, UpdateExtraServiceDto>(service);
