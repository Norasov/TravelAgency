using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Hotels;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Справочник отелей.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/hotels")]
public class HotelsController(IHotelService service)
    : DictionaryControllerBase<HotelListItemDto, HotelDto, CreateHotelDto, UpdateHotelDto>(service);
